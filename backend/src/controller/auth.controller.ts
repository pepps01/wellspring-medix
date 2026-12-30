import { and, count, desc, eq, gt, isNull } from "drizzle-orm";
import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import type { AppContext } from "../interfaces/app-context.interface.js";
import { requireUser, STAFF_ROLES } from "../middleware/auth.middleware.js";
import { audit } from "../models/audit.model.js";
import { awardPoints, POINTS } from "../models/reward.model.js";
import { createUser, findUserByContact, otpCodes, sessions, toPublicUser, users, type User } from "../models/user.model.js";
import { hashPassword, otpCode, randomToken, safeEqualHex, sha256, verifyPassword } from "../utils/crypto.js";
import { badRequest, tooMany, unauthorized } from "../utils/errors.js";
import { parseContact } from "../utils/identity.js";

const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_MAX_PER_HOUR = 5;
const OTP_MAX_ATTEMPTS = 5;

const PASSWORD_MAX_FAILURES = 5;
const PASSWORD_WINDOW_MS = 15 * 60 * 1000;
/** Failed password tries per email. In memory, so it resets when the server restarts. */
const passwordFailures = new Map<string, { count: number; windowStart: number }>();
/** Checked when no account matches, so a missing email takes as long to reject as a wrong password. */
const DUMMY_HASH = hashPassword(randomToken());

const passwordSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter your email address").max(200),
  password: z.string().min(1, "Enter your password").max(200),
});

const verifySchema = z.object({
  code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code"),
  firstName: z.string().trim().min(1).max(80).optional(),
  lastName: z.string().trim().min(1).max(80).optional(),
  referralCode: z.string().trim().toUpperCase().max(20).optional(),
});

export function createAuthController(ctx: AppContext) {
  const hashCode = (identifier: string, code: string) => sha256(`${ctx.config.otpPepper}:${identifier}:${code}`);

  return {
    /** POST /auth/otp/request — send a one-time code to an email address or phone number. */
    async requestOtp(req: FastifyRequest, reply: FastifyReply) {
      const contact = parseContact(req.body);
      if (!contact) throw badRequest("Enter a valid email address or phone number.");

      const [recent] = await ctx.db
        .select({ n: count() })
        .from(otpCodes)
        .where(and(eq(otpCodes.identifier, contact.value), gt(otpCodes.createdAt, new Date(Date.now() - 60 * 60 * 1000))));
      if ((recent?.n ?? 0) >= OTP_MAX_PER_HOUR) {
        throw tooMany("Too many codes requested. Please wait a while and try again.");
      }

      const code = otpCode();
      await ctx.db.insert(otpCodes).values({
        identifier: contact.value,
        codeHash: hashCode(contact.value, code),
        expiresAt: new Date(Date.now() + OTP_TTL_MS),
      });
      await ctx.notifier.sendOtp(contact, code);

      // Same response whether or not an account exists, so this can't be used to probe for users.
      return reply.status(202).send({ sent: true, channel: contact.kind, expiresInSeconds: OTP_TTL_MS / 1000 });
    },

    /** POST /auth/otp/verify — exchange the code for a session token; creates the account on first sign-in. */
    async verifyOtp(req: FastifyRequest) {
      const contact = parseContact(req.body);
      if (!contact) throw badRequest("Enter a valid email address or phone number.");
      const body = verifySchema.parse(req.body);

      const [otp] = await ctx.db
        .select()
        .from(otpCodes)
        .where(and(eq(otpCodes.identifier, contact.value), isNull(otpCodes.consumedAt), gt(otpCodes.expiresAt, new Date())))
        .orderBy(desc(otpCodes.createdAt))
        .limit(1);

      if (!otp || otp.attempts >= OTP_MAX_ATTEMPTS) {
        throw badRequest("That code has expired. Request a new one.");
      }
      if (!safeEqualHex(otp.codeHash, hashCode(contact.value, body.code))) {
        await ctx.db
          .update(otpCodes)
          .set({ attempts: otp.attempts + 1 })
          .where(eq(otpCodes.id, otp.id));
        throw badRequest("That code isn't right. Check it and try again.");
      }

      const token = randomToken();
      const expiresAt = new Date(Date.now() + ctx.config.sessionTtlDays * 24 * 60 * 60 * 1000);

      const result = await ctx.db.transaction(async (tx) => {
        // Consume atomically so one code can't open two sessions in parallel.
        const consumed = await tx
          .update(otpCodes)
          .set({ consumedAt: new Date() })
          .where(and(eq(otpCodes.id, otp.id), isNull(otpCodes.consumedAt)))
          .returning({ id: otpCodes.id });
        if (consumed.length === 0) throw badRequest("That code has already been used. Request a new one.");

        let user = await findUserByContact(tx, contact);
        const isNew = !user;
        if (!user) {
          let referrer: User | undefined;
          if (body.referralCode) {
            [referrer] = await tx.select().from(users).where(eq(users.referralCode, body.referralCode)).limit(1);
          }
          user = await createUser(tx, {
            contact,
            firstName: body.firstName,
            lastName: body.lastName,
            referredById: referrer?.id ?? null,
          });
          if (referrer) {
            // TODO(loyalty): the blueprint rewards the referrer on the friend's first order, once orders exist.
            await awardPoints(tx, { userId: user.id, points: POINTS.referralWelcome, reason: "referral_welcome", referenceId: referrer.id });
          }
          await audit(tx, {
            actorId: user.id,
            action: "user.registered",
            entityType: "user",
            entityId: user.id,
            metadata: { channel: contact.kind, referred: Boolean(referrer) },
          });
        }

        const [session] = await tx
          .insert(sessions)
          .values({ userId: user.id, tokenHash: sha256(token), expiresAt })
          .returning({ id: sessions.id });
        await audit(tx, { actorId: user.id, action: "auth.signed_in", entityType: "session", entityId: session.id, metadata: { ip: req.ip } });

        return { user, isNew };
      });

      return { token, expiresAt: expiresAt.toISOString(), isNewUser: result.isNew, user: toPublicUser(result.user) };
    },

    /** POST /auth/password/login — staff sign-in with email and password. */
    async passwordLogin(req: FastifyRequest) {
      const { email, password } = passwordSchema.parse(req.body);
      const now = Date.now();
      const failed = passwordFailures.get(email);
      if (failed && now - failed.windowStart < PASSWORD_WINDOW_MS && failed.count >= PASSWORD_MAX_FAILURES) {
        throw tooMany("Too many failed attempts. Wait 15 minutes and try again.");
      }

      const [user] = await ctx.db.select().from(users).where(eq(users.email, email)).limit(1);
      const isStaff = Boolean(user && STAFF_ROLES.includes(user.role) && user.passwordHash);
      const ok = isStaff
        ? verifyPassword(password, user!.passwordHash!)
        : (verifyPassword(password, DUMMY_HASH), false);
      if (!user || !ok) {
        const window = failed && now - failed.windowStart < PASSWORD_WINDOW_MS ? failed : { count: 0, windowStart: now };
        passwordFailures.set(email, { count: window.count + 1, windowStart: window.windowStart });
        throw unauthorized("That email and password don't match.");
      }
      passwordFailures.delete(email);

      const token = randomToken();
      const expiresAt = new Date(now + ctx.config.sessionTtlDays * 24 * 60 * 60 * 1000);
      const [session] = await ctx.db.insert(sessions).values({ userId: user.id, tokenHash: sha256(token), expiresAt }).returning({ id: sessions.id });
      await audit(ctx.db, { actorId: user.id, action: "auth.signed_in", entityType: "session", entityId: session.id, metadata: { ip: req.ip, method: "password" } });
      return { token, expiresAt: expiresAt.toISOString(), user: toPublicUser(user) };
    },

    /** DELETE /auth/session — sign out by revoking the current session. */
    async signOut(req: FastifyRequest, reply: FastifyReply) {
      const user = requireUser(req);
      await ctx.db.delete(sessions).where(eq(sessions.id, user.sessionId));
      await audit(ctx.db, { actorId: user.id, action: "auth.signed_out", entityType: "session", entityId: user.sessionId });
      return reply.status(204).send();
    },
  };
}

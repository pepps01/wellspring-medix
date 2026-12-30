import { createHash, randomBytes, randomInt, scryptSync, timingSafeEqual } from "node:crypto";

export const sha256 = (value: string | Buffer) => createHash("sha256").update(value).digest("hex");

/** URL-safe random token for bearer sessions. */
export const randomToken = (bytes = 32) => randomBytes(bytes).toString("base64url");

/** Six-digit numeric one-time code. */
export const otpCode = () => randomInt(0, 1_000_000).toString().padStart(6, "0");

// No 0/O/1/I so codes survive being read aloud or typed from SMS.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Human-friendly code, e.g. for referral codes and references. */
export function friendlyCode(length: number) {
  let out = "";
  for (let i = 0; i < length; i++) out += ALPHABET[randomInt(0, ALPHABET.length)];
  return out;
}

export function safeEqualHex(a: string, b: string) {
  const ab = Buffer.from(a, "hex");
  const bb = Buffer.from(b, "hex");
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

const SCRYPT = { N: 16384, r: 8, p: 1 } as const;

/** Stores a password as scrypt$salt$hash. Only used for staff accounts. */
export function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64, SCRYPT);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export function verifyPassword(password: string, stored: string) {
  const [scheme, saltB64, hashB64] = stored.split("$");
  if (scheme !== "scrypt" || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, "base64");
  const actual = scryptSync(password, Buffer.from(saltB64, "base64"), expected.length, SCRYPT);
  return timingSafeEqual(expected, actual);
}

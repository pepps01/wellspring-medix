import { z } from "zod";

const schema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    HOST: z.string().default("127.0.0.1"),
    PORT: z.coerce.number().int().min(1).max(65535).default(3001),
    /** Postgres connection string. When unset, an embedded PGlite database is used (dev/test only). */
    DATABASE_URL: z.string().url().optional(),
    PGLITE_DIR: z.string().default(".data/pglite"),
    UPLOAD_DIR: z.string().default(".data/uploads"),
    /** Comma-separated list of browser origins allowed to call the API. */
    WEB_ORIGIN: z.string().default("http://localhost:3000"),
    /** Secret mixed into OTP hashes so a leaked table can't be brute-forced offline. */
    OTP_PEPPER: z.string().min(16).optional(),
    SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(30),
    /**
     * How sign-in codes are delivered until an SMS/email provider is wired in.
     * "log" prints them to the server log (default outside production). In production
     * it must be set explicitly, and only for a private demo with no real patients.
     */
    OTP_DELIVERY: z.enum(["log", "none"]).optional(),
    /** Paystack secret key (sk_test_… or sk_live_…). Online payment is off until this is set. */
    PAYSTACK_SECRET_KEY: z.string().min(10).optional(),
    /** Where Paystack sends the customer back after paying (the web app). */
    FRONTEND_URL: z.string().url().default("http://localhost:3000"),
    /** Resend API key for campaign emails. Campaigns can't be sent until this is set. */
    RESEND_API_KEY: z.string().min(10).optional(),
    /** The From address on campaign emails, e.g. "Wellspring-Medix <hello@yourdomain.com>". */
    MAIL_FROM: z.string().min(3).optional(),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== "production") return;
    if (!env.DATABASE_URL) {
      ctx.addIssue({ code: "custom", path: ["DATABASE_URL"], message: "is required in production" });
    }
    if (!env.OTP_PEPPER) {
      ctx.addIssue({ code: "custom", path: ["OTP_PEPPER"], message: "is required in production" });
    }
  });

export type Config = {
  env: "development" | "test" | "production";
  host: string;
  port: number;
  databaseUrl?: string;
  pgliteDir: string;
  uploadDir: string;
  webOrigins: string[];
  otpPepper: string;
  sessionTtlDays: number;
  otpDelivery: "log" | "none";
  paystackSecretKey?: string;
  frontendUrl: string;
  resendApiKey?: string;
  mailFrom?: string;
};

/** Loads ./.env into process.env if present (Node's built-in loader; real env vars win). */
export function loadDotEnv(file = ".env") {
  try {
    process.loadEnvFile(file);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
  }
}

export function loadConfig(source: NodeJS.ProcessEnv = process.env): Config {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }
  const e = parsed.data;
  return {
    env: e.NODE_ENV,
    host: e.HOST,
    port: e.PORT,
    databaseUrl: e.DATABASE_URL,
    pgliteDir: e.PGLITE_DIR,
    uploadDir: e.UPLOAD_DIR,
    webOrigins: e.WEB_ORIGIN.split(",").map((o) => o.trim()).filter(Boolean),
    otpPepper: e.OTP_PEPPER ?? "dev-only-otp-pepper-change-me",
    sessionTtlDays: e.SESSION_TTL_DAYS,
    otpDelivery: e.OTP_DELIVERY ?? (e.NODE_ENV === "production" ? "none" : "log"),
    paystackSecretKey: e.PAYSTACK_SECRET_KEY,
    frontendUrl: e.FRONTEND_URL.replace(/\/+$/, ""),
    resendApiKey: e.RESEND_API_KEY,
    mailFrom: e.MAIL_FROM,
  };
}

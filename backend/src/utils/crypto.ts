import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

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

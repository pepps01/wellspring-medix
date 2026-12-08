import { z } from "zod";
import type { Contact } from "../interfaces/contact.interface.js";

/**
 * Normalises a phone number to E.164. Nigerian local numbers (0803…) become
 * +234803…; numbers already in international form keep their country code.
 */
export function normalisePhone(input: string): string | null {
  const compact = input.replace(/[\s\-().]/g, "");
  let digits: string;
  if (compact.startsWith("+")) digits = compact.slice(1);
  else if (compact.startsWith("00")) digits = compact.slice(2);
  else if (/^0\d{10}$/.test(compact)) digits = `234${compact.slice(1)}`;
  else digits = compact;
  if (!/^[1-9]\d{7,14}$/.test(digits)) return null;
  return `+${digits}`;
}

export const contactSchema = z.union([
  z.object({ email: z.string().trim().toLowerCase().email().max(254) }),
  z.object({ phone: z.string().trim().min(7).max(20) }),
]);

/** Validates and normalises `{ email }` or `{ phone }` into a single identifier. */
export function parseContact(input: unknown): Contact | null {
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) return null;
  if ("email" in parsed.data) return { kind: "email", value: parsed.data.email };
  const phone = normalisePhone(parsed.data.phone);
  return phone ? { kind: "phone", value: phone } : null;
}

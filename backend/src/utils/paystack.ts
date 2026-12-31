import { createHmac, timingSafeEqual } from "node:crypto";

const BASE_URL = "https://api.paystack.co";

export class PaystackError extends Error {}

async function call<T>(secretKey: string, path: string, init: { method?: "GET" | "POST"; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: init.method ?? "GET",
    headers: { authorization: `Bearer ${secretKey}`, "content-type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(15_000),
  });
  const json = (await res.json().catch(() => null)) as { status?: boolean; message?: string; data?: T } | null;
  if (!res.ok || !json?.status || json.data === undefined) {
    throw new PaystackError(json?.message ?? `Paystack returned ${res.status}`);
  }
  return json.data;
}

/** Starts a payment. Amount is in kobo, which is what Paystack expects for NGN. */
export function initializeTransaction(
  secretKey: string,
  input: { email: string; amountKobo: number; reference: string; callbackUrl: string },
) {
  return call<{ authorization_url: string; access_code: string; reference: string }>(secretKey, "/transaction/initialize", {
    method: "POST",
    body: { email: input.email, amount: input.amountKobo, reference: input.reference, callback_url: input.callbackUrl, currency: "NGN" },
  });
}

/** Asks Paystack directly whether a payment succeeded. Never trust a webhook body alone. */
export function verifyTransaction(secretKey: string, reference: string) {
  return call<{ status: string; amount: number; currency: string; reference: string }>(
    secretKey,
    `/transaction/verify/${encodeURIComponent(reference)}`,
  );
}

/** Paystack signs webhook bodies with HMAC-SHA512 of the raw request body, using the secret key. */
export function isValidWebhookSignature(secretKey: string, rawBody: Buffer, signature: string | undefined) {
  if (!signature) return false;
  const expected = Buffer.from(createHmac("sha512", secretKey).update(rawBody).digest("hex"), "utf8");
  const given = Buffer.from(signature, "utf8");
  return expected.length === given.length && timingSafeEqual(expected, given);
}

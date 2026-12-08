"use server";

import { redirect } from "next/navigation";
import { api, ApiError, errorMessage } from "@/lib/api";
import { clearSessionCookie, getToken, safeReturnPath, setSessionCookie } from "@/lib/session";
import type { ActionResult, User } from "@/lib/types";

/** The API takes { email } or { phone }; patients type either into one box. */
function contactBody(raw: unknown) {
  const value = String(raw ?? "").trim();
  if (!value) return null;
  return value.includes("@") ? { email: value } : { phone: value };
}

export async function requestCode(contact: string): Promise<ActionResult<{ channel: "email" | "phone" }>> {
  const body = contactBody(contact);
  if (!body) return { ok: false, error: "Enter your email address or phone number." };
  try {
    const res = await api<{ channel: "email" | "phone" }>("/auth/otp/request", { json: body });
    return { ok: true, data: { channel: res.channel } };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}

export async function verifyCode(input: {
  contact: string;
  code: string;
  firstName?: string;
  referralCode?: string;
  next?: string;
}): Promise<ActionResult> {
  const body = contactBody(input.contact);
  const code = String(input.code ?? "").replace(/\s/g, "");
  if (!body) return { ok: false, error: "Enter your email address or phone number." };
  if (!/^\d{6}$/.test(code)) return { ok: false, error: "Enter the 6-digit code." };

  try {
    const { token } = await api<{ token: string; user: User }>("/auth/otp/verify", {
      json: {
        ...body,
        code,
        firstName: input.firstName?.trim() || undefined,
        referralCode: input.referralCode?.trim() || undefined,
      },
    });
    await setSessionCookie(token);
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
  redirect(safeReturnPath(input.next));
}

export async function signOut() {
  const token = await getToken();
  if (token) {
    try {
      await api("/auth/session", { method: "DELETE", token });
    } catch (err) {
      // An already-expired session is fine; anything else still signs out locally.
      if (!(err instanceof ApiError)) console.error("sign-out failed", err);
    }
  }
  await clearSessionCookie();
  redirect("/");
}

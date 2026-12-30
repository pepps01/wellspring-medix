"use server";

import { redirect } from "next/navigation";
import { api, errorMessage } from "@/lib/api";
import { safeReturnPath, setSessionCookie } from "@/lib/session";
import type { ActionResult, User } from "@/lib/types";

/** Staff sign-in with email and password. Patients never see this form. */
export async function staffSignIn(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const email = String(fd.get("email") ?? "").trim();
  const password = String(fd.get("password") ?? "");
  const next = safeReturnPath(fd.get("next"), "/admin");
  if (!email || !password) return { ok: false, error: "Enter your email and password." };

  try {
    const { token } = await api<{ token: string; user: User }>("/auth/password/login", {
      json: { email, password },
    });
    await setSessionCookie(token);
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
  redirect(next);
}

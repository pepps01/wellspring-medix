import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { api, ApiError } from "@/lib/api";
import type { User } from "@/lib/types";

const COOKIE = "wm_session";
/** Matches the API's default session lifetime (SESSION_TTL_DAYS). */
const MAX_AGE = 30 * 24 * 60 * 60;

export async function getToken() {
  return (await cookies()).get(COOKIE)?.value ?? null;
}

/** Only callable from a Server Action or Route Handler. */
export async function setSessionCookie(token: string) {
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function clearSessionCookie() {
  (await cookies()).delete(COOKIE);
}

/** The signed-in user, or null. Deduplicated per request. */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const token = await getToken();
  if (!token) return null;
  try {
    return (await api<{ user: User }>("/me", { token })).user;
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return null; // expired or signed out elsewhere
    throw err;
  }
});

/** For pages that need a patient: sends guests to sign in and back again. */
export async function requireSession(returnTo: string) {
  const user = await getCurrentUser();
  const token = await getToken();
  if (!user || !token) redirect(`/signin?next=${encodeURIComponent(returnTo)}`);
  return { user, token };
}

/** Only same-site paths, so ?next= can't bounce a patient to another website. */
export function safeReturnPath(value: unknown, fallback = "/account") {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return fallback;
  }
  return value;
}

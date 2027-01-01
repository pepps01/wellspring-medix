import "server-only";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser, getToken } from "@/lib/session";
import type { User } from "@/lib/types";

/** Roles the API lets into /admin routes. Mirrors STAFF_ROLES in backend auth middleware. */
export const STAFF_ROLES: User["role"][] = ["admin", "pharmacist"];

export const isStaff = (user: Pick<User, "role">) => STAFF_ROLES.includes(user.role);

/**
 * Admin pages: guests are sent to sign in and back again. Signed-in patients get a
 * 404 so the section doesn't advertise itself.
 */
export async function requireStaff(returnTo: string) {
  const user = await getCurrentUser();
  const token = await getToken();
  if (!user || !token) redirect(`/staff/signin?next=${encodeURIComponent(returnTo)}`);
  if (!isStaff(user)) notFound();
  return { user, token };
}

/** The staff session token, or null for anyone else. For Server Actions. */
export async function staffToken() {
  const user = await getCurrentUser();
  const token = await getToken();
  return user && token && isStaff(user) ? token : null;
}

/** Customers, campaigns and other admin-only pages. Pharmacists are sent to the overview. */
export async function requireAdmin(returnTo: string) {
  const session = await requireStaff(returnTo);
  if (session.user.role !== "admin") notFound();
  return session;
}

"use server";

import { api, ApiError, errorMessage } from "@/lib/api";
import { getToken } from "@/lib/session";
import type { ActionResult } from "@/lib/types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function bookConsult(slotId: string): Promise<ActionResult> {
  if (!UUID.test(slotId)) return { ok: false, error: "Choose a time first." };
  const token = await getToken();
  if (!token) return { ok: false, error: "Sign in to book.", signIn: true };
  try {
    await api("/consults/bookings", { token, json: { slotId } });
    return { ok: true };
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return { ok: false, error: "Sign in to book.", signIn: true };
    return { ok: false, error: errorMessage(err) };
  }
}

export async function cancelConsult(bookingId: string): Promise<ActionResult> {
  if (!UUID.test(bookingId)) return { ok: false, error: "Booking not found." };
  const token = await getToken();
  if (!token) return { ok: false, error: "Sign in again to manage bookings.", signIn: true };
  try {
    await api(`/consults/bookings/${bookingId}/cancel`, { method: "POST", token });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}

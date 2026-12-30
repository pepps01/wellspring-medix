"use server";

import { revalidatePath, updateTag } from "next/cache";
import { api, errorMessage } from "@/lib/api";
import { staffToken } from "@/lib/staff";
import type { ActionResult } from "@/lib/types";

const text = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();
const checked = (fd: FormData, key: string) => fd.get(key) === "on";
/** Naira typed in a form → integer kobo, as the API stores prices. */
const toKobo = (value: string) => Math.round(Number(value) * 100);

/**
 * Runs an admin write. Checks the signed-in user is staff, turns API errors into a
 * message the form can show, then refreshes the admin pages (and the public catalogue
 * cache when products changed).
 */
async function run(fn: (token: string) => Promise<unknown>, { catalog = false } = {}): Promise<ActionResult> {
  const token = await staffToken();
  if (!token) return { ok: false, error: "Sign in with a staff account to make changes." };
  try {
    await fn(token);
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
  if (catalog) updateTag("catalog");
  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function reviewPrescription(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const id = text(fd, "id");
  const note = text(fd, "note");
  const approve = text(fd, "decision") === "approve";
  return run((token) =>
    api(`/admin/prescriptions/${encodeURIComponent(id)}/review`, {
      method: "POST",
      token,
      json: approve ? { decision: "approve", note: note || undefined } : { decision: "reject", note: note || undefined },
    }),
  );
}

export async function setPrescriptionStatus(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const id = text(fd, "id");
  const status = text(fd, "status");
  return run((token) =>
    api(`/admin/prescriptions/${encodeURIComponent(id)}/status`, { method: "POST", token, json: { status } }),
  );
}

/** Creates a product (mode=create) or updates one (mode=update, keyed by sku). */
export async function saveProduct(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const mode = text(fd, "mode");
  const stockRaw = text(fd, "stock");
  const common = {
    name: text(fd, "name"),
    priceKobo: toKobo(text(fd, "priceNaira")),
    detail: text(fd, "detail"),
    pharmacistCheck: checked(fd, "pharmacistCheck"),
  };

  if (mode === "create") {
    return run(
      (token) =>
        api("/admin/products", {
          method: "POST",
          token,
          json: {
            ...common,
            sku: text(fd, "sku"),
            category: text(fd, "category"),
            stock: Number(stockRaw || 0),
            active: true,
          },
        }),
      { catalog: true },
    );
  }

  const sku = text(fd, "sku");
  return run(
    (token) =>
      api(`/admin/products/${encodeURIComponent(sku)}`, {
        method: "PATCH",
        token,
        json: {
          ...common,
          active: checked(fd, "active"),
          // A blank stock box leaves the count unchanged.
          ...(stockRaw === "" ? {} : { stock: Number(stockRaw) }),
        },
      }),
    { catalog: true },
  );
}

/** Adds a consult slot. The time is entered as Lagos time (UTC+1), the clinic's timezone. */
export async function createSlot(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const local = text(fd, "startsAt");
  const startsAt = new Date(`${local}:00+01:00`);
  if (!local || Number.isNaN(startsAt.getTime())) return { ok: false, error: "Pick a date and time for the slot." };
  return run((token) =>
    api("/admin/consult-slots", {
      method: "POST",
      token,
      json: {
        type: text(fd, "type"),
        providerId: text(fd, "providerId") || undefined,
        durationMin: Number(text(fd, "durationMin") || 15),
        startsAt: startsAt.toISOString(),
      },
    }),
  );
}

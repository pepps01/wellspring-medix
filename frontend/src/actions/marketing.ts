"use server";

import { revalidatePath } from "next/cache";
import { api, errorMessage } from "@/lib/api";
import { getCurrentUser, getToken } from "@/lib/session";
import type { ActionResult } from "@/lib/types";

const text = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();

/** Turns offers and news on or off for the signed-in customer. */
export async function setMarketingOptIn(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const token = await getToken();
  if (!token) return { ok: false, error: "Sign in to change your preferences." };
  try {
    await api("/me/marketing", { method: "PATCH", token, json: { optIn: fd.get("optIn") === "on" } });
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
  revalidatePath("/account", "layout");
  return { ok: true };
}

/** Shared by the two campaign actions: only admins may run them, and the API checks it too. */
async function adminToken() {
  const user = await getCurrentUser();
  const token = await getToken();
  return user?.role === "admin" && token ? token : null;
}

export async function createCampaign(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const token = await adminToken();
  if (!token) return { ok: false, error: "Only admins can create campaigns." };
  try {
    await api("/admin/campaigns", {
      method: "POST",
      token,
      json: {
        name: text(fd, "name"),
        subject: text(fd, "subject"),
        body: text(fd, "body"),
        audience: text(fd, "audience"),
        bonusPoints: Number(text(fd, "bonusPoints") || 0),
      },
    });
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
  revalidatePath("/admin/campaigns");
  return { ok: true };
}

export async function sendCampaign(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const token = await adminToken();
  if (!token) return { ok: false, error: "Only admins can send campaigns." };
  try {
    await api(`/admin/campaigns/${encodeURIComponent(text(fd, "id"))}/send`, { method: "POST", token });
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
  revalidatePath("/admin/campaigns");
  return { ok: true };
}

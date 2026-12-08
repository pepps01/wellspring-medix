"use server";

import { api, ApiError, errorMessage } from "@/lib/api";
import { getToken } from "@/lib/session";
import type { ActionResult, Prescription } from "@/lib/types";

const MAX_BYTES = 10 * 1024 * 1024;

export async function uploadPrescription(form: FormData): Promise<ActionResult<{ reference: string }>> {
  const token = await getToken();
  if (!token) return { ok: false, error: "Sign in to send a prescription.", signIn: true };

  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Add a photo or PDF of your prescription first." };
  if (file.size > MAX_BYTES) return { ok: false, error: "That file is over 10 MB. Try a smaller photo or a PDF." };

  // Rebuild the body with only the fields the API accepts. The API checks the
  // file's actual bytes, so the browser-supplied type is not trusted here.
  const body = new FormData();
  body.set("patientName", String(form.get("patientName") ?? ""));
  body.set("contactPhone", String(form.get("contactPhone") ?? ""));
  body.set("fulfilment", form.get("fulfilment") === "pickup" ? "pickup" : "delivery");
  const notes = String(form.get("notes") ?? "").trim();
  if (notes) body.set("notes", notes);
  body.set("consent", form.get("consent") === "on" ? "true" : "false");
  body.set("file", file, file.name || "prescription");

  try {
    const { prescription } = await api<{ prescription: Prescription }>("/prescriptions", { token, form: body });
    return { ok: true, data: { reference: prescription.reference } };
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return { ok: false, error: "Sign in to send a prescription.", signIn: true };
    return { ok: false, error: errorMessage(err) };
  }
}

export async function cancelPrescription(id: string): Promise<ActionResult> {
  const token = await getToken();
  if (!token) return { ok: false, error: "Sign in again to manage prescriptions.", signIn: true };
  try {
    await api(`/prescriptions/${encodeURIComponent(id)}/cancel`, { method: "POST", token });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}

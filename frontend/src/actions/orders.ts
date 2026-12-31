"use server";

import { updateTag } from "next/cache";
import { api, errorMessage } from "@/lib/api";
import { getToken } from "@/lib/session";
import type { ActionResult, Order } from "@/lib/types";

const text = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();

type PlaceResult = { id: string; authorizationUrl?: string; paymentError?: string };

/**
 * Places an order from the cart. The browser sends only SKUs and quantities; the API
 * prices the order and reserves the stock. For online payment it then starts the
 * Paystack payment and returns the page to send the customer to.
 */
export async function placeOrder(_prev: ActionResult<PlaceResult> | null, fd: FormData): Promise<ActionResult<PlaceResult>> {
  const token = await getToken();
  if (!token) return { ok: false, error: "Sign in to place an order." };

  let items: unknown;
  try {
    items = JSON.parse(String(fd.get("items") ?? "[]"));
  } catch {
    return { ok: false, error: "We couldn't read your cart. Refresh the page and try again." };
  }

  const paymentMethod = text(fd, "paymentMethod") === "paystack" ? "paystack" : "on_fulfilment";
  let order: Order;
  try {
    ({ order } = await api<{ order: Order }>("/orders", {
      method: "POST",
      token,
      json: {
        items,
        fulfilment: text(fd, "fulfilment"),
        paymentMethod,
        contactName: text(fd, "contactName"),
        contactPhone: text(fd, "contactPhone"),
        deliveryAddress: text(fd, "deliveryAddress") || undefined,
        notes: text(fd, "notes") || undefined,
      },
    }));
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
  // Stock has changed, so the shop's stock badges must be fresh.
  updateTag("catalog");

  if (paymentMethod !== "paystack") return { ok: true, data: { id: order.id } };

  try {
    const { authorizationUrl } = await api<{ authorizationUrl: string }>(`/orders/${order.id}/pay`, {
      method: "POST",
      token,
      json: { email: text(fd, "email") || undefined },
    });
    return { ok: true, data: { id: order.id, authorizationUrl } };
  } catch (err) {
    // The order is saved and holds its stock for 30 minutes, so the customer can pay from the order page.
    return { ok: true, data: { id: order.id, paymentError: errorMessage(err) } };
  }
}

/** Starts (or restarts) the Paystack payment for an unpaid order. */
export async function startOnlinePayment(orderId: string, email?: string): Promise<ActionResult<{ url: string }>> {
  const token = await getToken();
  if (!token) return { ok: false, error: "Sign in to pay for this order." };
  try {
    const { authorizationUrl } = await api<{ authorizationUrl: string }>(`/orders/${encodeURIComponent(orderId)}/pay`, {
      method: "POST",
      token,
      json: { email: email?.trim() || undefined },
    });
    return { ok: true, data: { url: authorizationUrl } };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}

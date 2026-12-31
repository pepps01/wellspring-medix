"use server";

import { updateTag } from "next/cache";
import { api, errorMessage } from "@/lib/api";
import { getToken } from "@/lib/session";
import type { ActionResult, Order } from "@/lib/types";

const text = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();

/**
 * Places an order from the cart. The browser sends only SKUs and quantities; the API
 * prices the order and reserves the stock.
 */
export async function placeOrder(
  _prev: ActionResult<{ id: string }> | null,
  fd: FormData,
): Promise<ActionResult<{ id: string }>> {
  const token = await getToken();
  if (!token) return { ok: false, error: "Sign in to place an order." };

  let items: unknown;
  try {
    items = JSON.parse(String(fd.get("items") ?? "[]"));
  } catch {
    return { ok: false, error: "We couldn't read your cart. Refresh the page and try again." };
  }

  try {
    const { order } = await api<{ order: Order }>("/orders", {
      method: "POST",
      token,
      json: {
        items,
        fulfilment: text(fd, "fulfilment"),
        contactName: text(fd, "contactName"),
        contactPhone: text(fd, "contactPhone"),
        deliveryAddress: text(fd, "deliveryAddress") || undefined,
        notes: text(fd, "notes") || undefined,
      },
    });
    // Stock has changed, so the shop's stock badges must be fresh.
    updateTag("catalog");
    return { ok: true, data: { id: order.id } };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}

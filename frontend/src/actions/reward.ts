"use server";

import { api, errorMessage } from "@/lib/api";
import { getToken } from "@/lib/session";
import type { ActionResult } from "@/lib/types";

export async function redeemReward(
  tierPoints: number,
): Promise<ActionResult<{ voucherCode: string; reward: string; balance: number }>> {
  if (!Number.isInteger(tierPoints)) return { ok: false, error: "Reward not found." };
  const token = await getToken();
  if (!token) return { ok: false, error: "Sign in to redeem points.", signIn: true };
  try {
    const data = await api<{ voucherCode: string; reward: string; balance: number }>("/rewards/redeem", {
      token,
      json: { tierPoints },
    });
    return { ok: true, data };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}

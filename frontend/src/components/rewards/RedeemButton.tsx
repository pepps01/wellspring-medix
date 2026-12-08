"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { redeemReward } from "@/actions/reward";

export function RedeemButton({ points, reward }: { points: number; reward: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [voucher, setVoucher] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (voucher) {
    return (
      <span role="status" className="flex flex-col items-end text-right text-sm">
        <span className="text-subtle">Your voucher</span>
        <strong className="font-semibold tracking-wide text-berry-dark">{voucher}</strong>
      </span>
    );
  }

  return (
    <span className="flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={pending}
        className="text-sm font-semibold text-berry-dark hover:text-ink disabled:opacity-50"
        onClick={() => {
          if (!window.confirm(`Spend ${points.toLocaleString("en-NG")} points on “${reward}”?`)) return;
          setError(null);
          startTransition(async () => {
            const result = await redeemReward(points);
            if (result.ok) {
              setVoucher(result.data.voucherCode);
              router.refresh();
            } else {
              setError(result.error);
            }
          });
        }}
      >
        {pending ? "Redeeming…" : "Redeem"}
      </button>
      {error && (
        <span role="alert" className="max-w-48 text-right text-xs text-berry-dark">
          {error}
        </span>
      )}
    </span>
  );
}

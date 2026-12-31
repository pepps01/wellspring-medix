"use client";

import { useState, useTransition } from "react";
import { startOnlinePayment } from "@/actions/orders";
import { buttonClass } from "@/components/ui/button";

const inputClass =
  "min-h-11 w-full rounded-xl border border-line bg-white px-3 text-[15px] text-ink placeholder:text-subtle focus:border-berry focus:outline-none";

/** Starts the Paystack payment for an order that was placed but not yet paid. */
export function PayNowButton({ orderId }: { orderId: string }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1.5 text-sm font-medium text-text">
        Email for your receipt (only if we don&apos;t have one for you)
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
      </label>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const result = await startOnlinePayment(orderId, email);
            if (result.ok) window.location.assign(result.data.url);
            else setError(result.error);
          })
        }
        className={buttonClass("primary", "lg", "w-full")}
      >
        {pending ? "Opening payment…" : "Pay now"}
      </button>
      {error && (
        <p role="alert" className="text-sm font-medium text-berry-dark">
          {error}
        </p>
      )}
    </div>
  );
}

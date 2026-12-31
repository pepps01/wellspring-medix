"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { placeOrder } from "@/actions/orders";
import { buttonClass } from "@/components/ui/button";
import { useCart } from "@/components/shop/CartProvider";
import { formatNaira } from "@/lib/format";
import type { ActionResult, Product } from "@/lib/types";

const inputClass =
  "min-h-11 w-full rounded-xl border border-line bg-white px-3 text-[15px] text-ink placeholder:text-subtle focus:border-berry focus:outline-none";

type PlaceResult = { id: string; authorizationUrl?: string; paymentError?: string };

export function CheckoutForm({ products, paystackEnabled }: { products: Product[]; paystackEnabled: boolean }) {
  const { lines, clear } = useCart();
  const router = useRouter();
  const [state, formAction, pending] = useActionState<ActionResult<PlaceResult> | null, FormData>(placeOrder, null);

  // Controlled inputs: React clears uncontrolled fields after a form action, which would
  // wipe what the customer typed if the order is refused.
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [fulfilment, setFulfilment] = useState<"pickup" | "delivery">("pickup");
  const [paymentMethod, setPaymentMethod] = useState<"on_fulfilment" | "paystack">("on_fulfilment");
  const [email, setEmail] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!state?.ok) return;
    // Online payment: send the customer to Paystack. The cart is cleared either way,
    // because the order exists and holds its stock.
    clear();
    if (state.data.authorizationUrl) {
      window.location.assign(state.data.authorizationUrl);
      return;
    }
    router.push(`/orders/${state.data.id}${state.data.paymentError ? "?payment=failed" : ""}`);
  }, [state, clear, router]);

  const items = products
    .filter((p) => lines[p.sku])
    .map((p) => ({ ...p, qty: lines[p.sku], total: p.priceKobo * lines[p.sku] }));
  const subtotal = items.reduce((sum, i) => sum + i.total, 0);
  const needsCheck = items.some((i) => i.pharmacistCheck);
  const cartPayload = JSON.stringify(Object.entries(lines).map(([sku, quantity]) => ({ sku, quantity })));

  if (items.length === 0 && !state?.ok) {
    return (
      <div className="rounded-[26px] bg-white p-8 text-center">
        <p className="text-lg text-ink">Your cart is empty.</p>
        <Link href="/shop" className={`${buttonClass("primary")} mt-5`}>
          Go to the shop
        </Link>
      </div>
    );
  }

  const choiceClass = "flex items-start gap-3 rounded-2xl border border-line p-4 has-[:checked]:border-berry";

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1.2fr_1fr]">
      <form action={formAction} className="flex flex-col gap-5 rounded-[26px] bg-white p-6 sm:p-8">
        <input type="hidden" name="items" value={cartPayload} />

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 text-lg font-semibold text-ink">How would you like to get it?</legend>
          <label className={choiceClass}>
            <input
              type="radio"
              name="fulfilment"
              value="pickup"
              checked={fulfilment === "pickup"}
              onChange={() => setFulfilment("pickup")}
              className="mt-1 size-4 accent-berry"
            />
            <span className="flex flex-col">
              <span className="font-semibold text-text">Pick up at the pharmacy</span>
              <span className="text-sm text-muted">We&apos;ll message you when it&apos;s ready.</span>
            </span>
          </label>
          <label className={choiceClass}>
            <input
              type="radio"
              name="fulfilment"
              value="delivery"
              checked={fulfilment === "delivery"}
              onChange={() => setFulfilment("delivery")}
              className="mt-1 size-4 accent-berry"
            />
            <span className="flex flex-col">
              <span className="font-semibold text-text">Deliver to me</span>
              <span className="text-sm text-muted">Delivery fee confirmed by phone.</span>
            </span>
          </label>
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 text-lg font-semibold text-ink">How would you like to pay?</legend>
          <label className={choiceClass}>
            <input
              type="radio"
              name="paymentMethod"
              value="on_fulfilment"
              checked={paymentMethod === "on_fulfilment"}
              onChange={() => setPaymentMethod("on_fulfilment")}
              className="mt-1 size-4 accent-berry"
            />
            <span className="flex flex-col">
              <span className="font-semibold text-text">Pay on pickup or delivery</span>
              <span className="text-sm text-muted">Cash or transfer when you collect or receive it.</span>
            </span>
          </label>
          {paystackEnabled && (
            <label className={choiceClass}>
              <input
                type="radio"
                name="paymentMethod"
                value="paystack"
                checked={paymentMethod === "paystack"}
                onChange={() => setPaymentMethod("paystack")}
                className="mt-1 size-4 accent-berry"
              />
              <span className="flex flex-col">
                <span className="font-semibold text-text">Pay now by card or bank transfer</span>
                <span className="text-sm text-muted">Secured by Paystack.</span>
              </span>
            </label>
          )}
        </fieldset>

        {paymentMethod === "paystack" && (
          <label className="flex flex-col gap-1.5 text-sm font-medium text-text">
            Email for your payment receipt
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
            />
          </label>
        )}

        <label className="flex flex-col gap-1.5 text-sm font-medium text-text">
          Your name
          <input
            name="contactName"
            required
            minLength={2}
            autoComplete="name"
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-text">
          Phone number
          <input
            name="contactPhone"
            type="tel"
            required
            autoComplete="tel"
            placeholder="0812 926 5836"
            value={contactPhone}
            onChange={(e) => setContactPhone(e.target.value)}
            className={inputClass}
          />
        </label>
        {fulfilment === "delivery" && (
          <label className="flex flex-col gap-1.5 text-sm font-medium text-text">
            Delivery address
            <textarea
              name="deliveryAddress"
              required
              rows={3}
              maxLength={300}
              autoComplete="street-address"
              value={deliveryAddress}
              onChange={(e) => setDeliveryAddress(e.target.value)}
              className={inputClass}
            />
          </label>
        )}
        <label className="flex flex-col gap-1.5 text-sm font-medium text-text">
          Notes for the pharmacist (optional)
          <textarea name="notes" rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} />
        </label>

        <div className="flex flex-col gap-3">
          <button type="submit" disabled={pending || items.length === 0} className={buttonClass("primary", "lg", "w-full")}>
            {pending
              ? "Placing your order…"
              : paymentMethod === "paystack"
                ? `Continue to payment · ${formatNaira(subtotal)}`
                : `Place order · ${formatNaira(subtotal)}`}
          </button>
          {paymentMethod === "on_fulfilment" && (
            <p className="text-center text-sm text-subtle">You pay when you collect or receive your order. No card needed.</p>
          )}
          {state && !state.ok && (
            <p role="alert" className="rounded-2xl bg-petal p-3 text-sm font-medium text-berry-dark">
              {state.error}
            </p>
          )}
        </div>
      </form>

      <aside className="flex flex-col gap-4 rounded-[26px] bg-white p-6">
        <h2 className="text-lg font-semibold text-ink">Your order</h2>
        <ul className="flex flex-col divide-y divide-line">
          {items.map((i) => (
            <li key={i.sku} className="flex justify-between gap-3 py-2.5 text-[15px]">
              <span className="text-text">
                {i.name} <span className="text-subtle">× {i.qty}</span>
              </span>
              <span className="font-medium whitespace-nowrap">{formatNaira(i.total)}</span>
            </li>
          ))}
        </ul>
        <div className="flex justify-between border-t border-line pt-3 text-lg font-semibold text-ink">
          <span>Total</span>
          <span>{formatNaira(subtotal)}</span>
        </div>
        {needsCheck && (
          <p className="rounded-2xl bg-sky p-3 text-sm text-[#0b4f7c]">
            Some items need a quick pharmacist check before dispatch. We&apos;ll message you if we have questions.
          </p>
        )}
        <Link href="/shop#cart" className="self-start text-sm font-semibold text-berry-dark hover:text-ink">
          ← Back to the shop
        </Link>
      </aside>
    </div>
  );
}

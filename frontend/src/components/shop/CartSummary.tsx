"use client";

import { CartIcon } from "@/components/icons";
import { useCart } from "@/components/shop/CartProvider";
import { buttonClass } from "@/components/ui/button";
import { formatNaira } from "@/lib/format";
import type { Product } from "@/lib/types";

export function CartSummary({ products }: { products: Product[] }) {
  const { lines, clear } = useCart();
  // Only lines that still match a live product count; prices always come from the catalogue.
  const items = products
    .filter((p) => lines[p.sku])
    .map((p) => ({ ...p, qty: lines[p.sku], total: p.priceKobo * lines[p.sku] }));
  const count = items.reduce((sum, i) => sum + i.qty, 0);
  const subtotal = items.reduce((sum, i) => sum + i.total, 0);
  const needsCheck = items.some((i) => i.pharmacistCheck);

  return (
    <aside
      id="cart"
      aria-labelledby="cart-title"
      className="flex scroll-mt-28 flex-col gap-4 rounded-[var(--radius-card)] bg-white p-6"
    >
      <h2 id="cart-title" className="flex items-center gap-2 text-xl font-semibold text-ink">
        <CartIcon size={22} /> Your cart
      </h2>

      {count === 0 ? (
        <p className="text-[15px] leading-relaxed text-muted">
          Nothing here yet. Add products, or upload a prescription and we&apos;ll prepare it for you.
        </p>
      ) : (
        <>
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
            <span>Subtotal</span>
            <span>{formatNaira(subtotal)}</span>
          </div>
          <p className="text-sm text-subtle">Delivery fee is calculated by zone at checkout.</p>
          {needsCheck && (
            <p className="rounded-2xl bg-sky p-3 text-sm text-[#0b4f7c]">
              Some items need a quick pharmacist check before dispatch. We&apos;ll message you if we have questions.
            </p>
          )}
          {/* TODO(api): checkout — needs the orders + payments API (Paystack primary, Stripe fallback). */}
          <button type="button" className={buttonClass("primary", "lg", "w-full")} disabled title="Checkout is coming soon">
            Checkout — coming soon
          </button>
          <button type="button" onClick={clear} className="self-center text-sm font-medium text-subtle underline">
            Empty cart
          </button>
        </>
      )}
    </aside>
  );
}

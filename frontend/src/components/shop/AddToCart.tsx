"use client";

import { MinusIcon, PlusIcon } from "@/components/icons";
import { useCart } from "@/components/shop/CartProvider";

export function AddToCart({ productId, productName }: { productId: string; productName: string }) {
  const { lines, add, decrement } = useCart();
  const qty = lines[productId] ?? 0;

  if (qty === 0) {
    return (
      <button
        type="button"
        onClick={() => add(productId)}
        aria-label={`Add ${productName} to cart`}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-ink px-4 font-semibold text-white hover:bg-[#0d1e38]"
      >
        <PlusIcon size={18} /> Add
      </button>
    );
  }

  return (
    <div className="flex items-center gap-1 rounded-full bg-petal p-1" role="group" aria-label={`${productName} quantity`}>
      <button
        type="button"
        onClick={() => decrement(productId)}
        aria-label={`Remove one ${productName}`}
        className="flex size-9 items-center justify-center rounded-full bg-white text-berry-dark"
      >
        <MinusIcon size={18} />
      </button>
      <span className="min-w-6 text-center font-semibold text-berry-dark" aria-live="polite">
        {qty}
      </span>
      <button
        type="button"
        onClick={() => add(productId)}
        aria-label={`Add one more ${productName}`}
        className="flex size-9 items-center justify-center rounded-full bg-white text-berry-dark"
      >
        <PlusIcon size={18} />
      </button>
    </div>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { CheckoutForm } from "@/components/checkout/CheckoutForm";
import { api } from "@/lib/api";
import { getProducts } from "@/lib/catalog";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false },
};

export default function CheckoutPage() {
  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-6 pt-12 pb-16">
      <h1 className="text-[40px] leading-tight font-semibold tracking-tight text-ink">Checkout</h1>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-[26px] bg-blush" aria-busy="true" />}>
        <CheckoutContent />
      </Suspense>
    </div>
  );
}

async function CheckoutContent() {
  await requireSession("/checkout");
  const [products, config] = await Promise.all([
    getProducts(),
    api<{ paymentMethods: string[] }>("/config"),
  ]);
  return <CheckoutForm products={products} paystackEnabled={config.paymentMethods.includes("paystack")} />;
}

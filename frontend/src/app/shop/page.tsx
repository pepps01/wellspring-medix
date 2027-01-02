import type { Metadata } from "next";
import { Suspense } from "react";
import { Catalog } from "@/components/shop/Catalog";

export const metadata: Metadata = {
  title: "Shop",
  description:
    "Shop medicines, vitamins, mother & baby products, skin care and health devices online, checked by our pharmacists. Pick up in Surulere, Lagos or get delivery.",
  alternates: { canonical: "/shop" },
};

export default function ShopPage(props: PageProps<"/shop">) {
  return (
    <Suspense fallback={<div className="mx-auto h-96 max-w-[1200px] animate-pulse px-6 pt-12" aria-busy="true" />}>
      <Catalog searchParams={props.searchParams} />
    </Suspense>
  );
}

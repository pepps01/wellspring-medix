import type { Metadata } from "next";
import { Catalog } from "@/components/shop/Catalog";

export const metadata: Metadata = {
  title: "Shop",
  description: "Everyday medicines, vitamins, mother & baby and health devices — checked by our pharmacists.",
};

export default function ShopPage() {
  return <Catalog />;
}

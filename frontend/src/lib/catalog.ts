import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { api } from "@/lib/api";
import type { Category, ConsultSlot, Product } from "@/lib/types";

/** Public catalogue, cached on the server and refreshed hourly. */
export async function getCategories() {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog");
  return (await api<{ categories: Category[] }>("/catalog/categories")).categories;
}

export type PageInfo = { page: number; pageSize: number; total: number; pageCount: number };

/** One page of the public shop, optionally within a category. */
export async function getProductPage({ category, page, pageSize }: { category?: string; page: number; pageSize: number }) {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog");
  const qs = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (category) qs.set("category", category);
  return api<{ products: Product[]; pagination: PageInfo }>(`/catalog/products?${qs}`);
}

/** Every active product. The cart can hold items from any page, so it needs them all. */
export async function getProducts() {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog");
  const first = await api<{ products: Product[]; pagination: PageInfo }>("/catalog/products?page=1&pageSize=60");
  const rest = await Promise.all(
    Array.from({ length: first.pagination.pageCount - 1 }, (_, i) =>
      api<{ products: Product[] }>(`/catalog/products?page=${i + 2}&pageSize=60`),
    ),
  );
  return [...first.products, ...rest.flatMap((r) => r.products)];
}

/** Open consult times change with every booking, so these are never cached. */
export async function getConsultSlots() {
  return (await api<{ slots: ConsultSlot[] }>("/consults/slots?days=7")).slots;
}

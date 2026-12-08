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

export async function getProducts() {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog");
  return (await api<{ products: Product[] }>("/catalog/products")).products;
}

/** Open consult times change with every booking, so these are never cached. */
export async function getConsultSlots() {
  return (await api<{ slots: ConsultSlot[] }>("/consults/slots?days=7")).slots;
}

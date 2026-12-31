import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { api } from "@/lib/api";
import { formatDayTime, formatNaira } from "@/lib/format";
import { orderStatusLabel } from "@/lib/orders";
import { requireSession } from "@/lib/session";
import type { Order } from "@/lib/types";

export const metadata: Metadata = { title: "My orders", robots: { index: false } };

export default function OrdersPage() {
  return (
    <div className="mx-auto flex max-w-[900px] flex-col gap-6 px-6 pt-12 pb-16">
      <h1 className="text-[40px] leading-tight font-semibold tracking-tight text-ink">My orders</h1>
      <Suspense fallback={<div className="h-48 animate-pulse rounded-[26px] bg-blush" aria-busy="true" />}>
        <OrderList />
      </Suspense>
    </div>
  );
}

async function OrderList() {
  const { token } = await requireSession("/orders");
  const { orders } = await api<{ orders: Order[] }>("/orders", { token });
  if (orders.length === 0) {
    return (
      <div className="rounded-[26px] bg-white p-8 text-center">
        <p className="text-muted">You haven&apos;t placed an order yet.</p>
        <Link href="/shop" className="mt-4 inline-block font-semibold text-berry-dark hover:text-ink">
          Browse the shop →
        </Link>
      </div>
    );
  }
  return (
    <ul className="flex flex-col gap-3">
      {orders.map((o) => (
        <li key={o.id}>
          <Link href={`/orders/${o.id}`} className="flex flex-wrap items-center justify-between gap-3 rounded-[22px] bg-white p-5 hover:bg-petal">
            <span className="flex flex-col">
              <span className="font-semibold text-text">#{o.reference}</span>
              <span className="text-sm text-subtle">{formatDayTime(o.createdAt)}</span>
            </span>
            <span className="flex flex-col items-end">
              <span className="font-semibold text-ink">{formatNaira(o.totalKobo)}</span>
              <span className="text-sm text-muted">{orderStatusLabel[o.status]}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

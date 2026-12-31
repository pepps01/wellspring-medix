import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { api, ApiError } from "@/lib/api";
import { formatDayTime, formatNaira } from "@/lib/format";
import { fulfilmentLabel, orderStatusLabel } from "@/lib/orders";
import { requireSession } from "@/lib/session";
import type { Order } from "@/lib/types";

export const metadata: Metadata = { title: "Order", robots: { index: false } };

/** Each order is private and rendered per request, so this route is not prerendered. */
export const instant = false;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function OrderPage(props: PageProps<"/orders/[id]">) {
  return (
    <div className="mx-auto flex max-w-[900px] flex-col gap-6 px-6 pt-12 pb-16">
      <Suspense fallback={<div className="h-72 animate-pulse rounded-[26px] bg-blush" aria-busy="true" />}>
        <OrderDetail {...props} />
      </Suspense>
    </div>
  );
}

async function OrderDetail(props: PageProps<"/orders/[id]">) {
  const { id } = await props.params;
  if (!UUID.test(id)) notFound();
  const { token } = await requireSession(`/orders/${id}`);

  let order: Order;
  try {
    ({ order } = await api<{ order: Order }>(`/orders/${id}`, { token }));
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }

  return (
    <>
      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold tracking-wide text-berry-dark uppercase">{orderStatusLabel[order.status]}</p>
        <h1 className="text-[36px] leading-tight font-semibold tracking-tight text-ink">Order #{order.reference}</h1>
        <p className="text-muted">Placed {formatDayTime(order.createdAt)}</p>
      </div>

      <section className="flex flex-col gap-4 rounded-[26px] bg-white p-6">
        <h2 className="text-lg font-semibold text-ink">Items</h2>
        <ul className="flex flex-col divide-y divide-line">
          {order.items.map((i) => (
            <li key={i.sku} className="flex justify-between gap-3 py-2.5 text-[15px]">
              <span className="text-text">
                {i.name} <span className="text-subtle">× {i.quantity}</span>
              </span>
              <span className="font-medium whitespace-nowrap">{formatNaira(i.priceKobo * i.quantity)}</span>
            </li>
          ))}
        </ul>
        <div className="flex justify-between border-t border-line pt-3 text-lg font-semibold text-ink">
          <span>Total</span>
          <span>{formatNaira(order.totalKobo)}</span>
        </div>
        <p className="text-sm text-muted">Pay when you {order.fulfilment === "pickup" ? "collect" : "receive"} your order.</p>
      </section>

      <section className="flex flex-col gap-2 rounded-[26px] bg-white p-6 text-[15px]">
        <h2 className="text-lg font-semibold text-ink">Details</h2>
        <p>
          <span className="text-muted">Method:</span> {fulfilmentLabel[order.fulfilment]}
        </p>
        {order.deliveryAddress && (
          <p>
            <span className="text-muted">Deliver to:</span> {order.deliveryAddress}
          </p>
        )}
        <p>
          <span className="text-muted">Name:</span> {order.contactName}
        </p>
        <p>
          <span className="text-muted">Phone:</span> {order.contactPhone}
        </p>
        {order.notes && (
          <p>
            <span className="text-muted">Notes:</span> {order.notes}
          </p>
        )}
      </section>

      <Link href="/orders" className="font-semibold text-berry-dark hover:text-ink">
        ← All my orders
      </Link>
    </>
  );
}

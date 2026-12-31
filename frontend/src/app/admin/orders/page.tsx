import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { setOrderStatus } from "@/actions/admin";
import { ActionForm } from "@/components/admin/ActionForm";
import { AdminLoading } from "@/components/admin/AdminLoading";
import { cardClass } from "@/components/admin/classes";
import { buttonClass } from "@/components/ui/button";
import { api } from "@/lib/api";
import { formatDayTime, formatNaira } from "@/lib/format";
import { fulfilmentLabel, orderStatusLabel } from "@/lib/orders";
import { requireStaff } from "@/lib/staff";
import type { Order, OrderStatus } from "@/lib/types";

export const metadata: Metadata = { title: "Orders", robots: { index: false } };

const FILTERS: { value: string; label: string }[] = [
  { value: "", label: "Open" },
  { value: "placed", label: "Received" },
  { value: "preparing", label: "Preparing" },
  { value: "ready", label: "Ready" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

/** The next steps staff can take from each status (mirrors the API). */
const NEXT: Partial<Record<OrderStatus, { status: OrderStatus; label: string }[]>> = {
  placed: [
    { status: "preparing", label: "Start preparing" },
    { status: "cancelled", label: "Cancel" },
  ],
  preparing: [
    { status: "ready", label: "Mark ready" },
    { status: "cancelled", label: "Cancel" },
  ],
  ready: [
    { status: "completed", label: "Mark completed" },
    { status: "cancelled", label: "Cancel" },
  ],
};

export default function AdminOrdersPage(props: PageProps<"/admin/orders">) {
  return (
    <Suspense fallback={<AdminLoading />}>
      <OrdersContent {...props} />
    </Suspense>
  );
}

async function OrdersContent(props: PageProps<"/admin/orders">) {
  const { status } = await props.searchParams;
  const filter = FILTERS.some((f) => f.value === status) ? (status as string) : "";
  const { token } = await requireStaff("/admin/orders");
  const { orders } = await api<{ orders: Order[] }>(`/admin/orders${filter ? `?status=${filter}` : ""}`, { token });

  return (
    <section className="flex flex-col gap-5">
      <nav aria-label="Filter orders">
        <ul className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <li key={f.value || "open"}>
              <Link
                href={f.value ? `/admin/orders?status=${f.value}` : "/admin/orders"}
                aria-current={filter === f.value ? "page" : undefined}
                className={buttonClass(filter === f.value ? "ink" : "outline", "md")}
              >
                {f.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {orders.length === 0 ? (
        <p className={cardClass}>No orders here right now.</p>
      ) : (
        orders.map((o) => (
          <article key={o.id} className={`${cardClass} gap-3`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex flex-col">
                <h2 className="text-lg font-semibold text-ink">#{o.reference}</h2>
                <span className="text-sm text-muted">
                  {formatDayTime(o.createdAt)} · {fulfilmentLabel[o.fulfilment]} · {o.contactName} · {o.contactPhone}
                </span>
                {o.deliveryAddress && <span className="text-sm text-text">Deliver to: {o.deliveryAddress}</span>}
                {o.notes && <span className="text-sm text-text">Notes: {o.notes}</span>}
              </div>
              <span className="rounded-full bg-petal px-3 py-1 text-sm font-semibold text-berry-dark">
                {orderStatusLabel[o.status]}
              </span>
            </div>
            <ul className="flex flex-col gap-1 text-[15px]">
              {o.items.map((i) => (
                <li key={i.sku} className="flex justify-between gap-3">
                  <span>
                    {i.name} × {i.quantity}
                  </span>
                  <span className="text-muted">{formatNaira(i.priceKobo * i.quantity)}</span>
                </li>
              ))}
              <li className="flex justify-between gap-3 border-t border-line pt-2 font-semibold text-ink">
                <span>Total</span>
                <span>{formatNaira(o.totalKobo)}</span>
              </li>
            </ul>
            {(NEXT[o.status] ?? []).length > 0 && (
              <div className="flex flex-wrap gap-2">
                {(NEXT[o.status] ?? []).map((step) => (
                  <ActionForm
                    key={step.status}
                    action={setOrderStatus}
                    submitLabel={step.label}
                    variant={step.status === "cancelled" ? "outline" : "ink"}
                  >
                    <input type="hidden" name="id" value={o.id} />
                    <input type="hidden" name="status" value={step.status} />
                  </ActionForm>
                ))}
              </div>
            )}
          </article>
        ))
      )}
    </section>
  );
}

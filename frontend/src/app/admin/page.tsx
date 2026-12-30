import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminLoading } from "@/components/admin/AdminLoading";
import { api } from "@/lib/api";
import { requireStaff } from "@/lib/staff";
import type { Prescription, Product } from "@/lib/types";
import { cardClass } from "@/components/admin/classes";

export const metadata: Metadata = { title: "Overview", robots: { index: false } };

export default function AdminOverview() {
  return (
    <Suspense fallback={<AdminLoading />}>
      <OverviewContent />
    </Suspense>
  );
}

async function OverviewContent() {
  const { token } = await requireStaff("/admin");
  const [queue, catalogue] = await Promise.all([
    api<{ prescriptions: Prescription[] }>("/admin/prescriptions", { token }),
    api<{ products: (Product & { stock: number; active: boolean })[] }>("/admin/products", { token }),
  ]);
  const lowStock = catalogue.products.filter((p) => p.active && p.stock <= 5).length;

  return (
    <div className="grid gap-5 md:grid-cols-3">
      <Link href="/admin/prescriptions" className={`${cardClass} transition-colors hover:bg-petal`}>
        <span className="text-sm text-muted">Prescriptions waiting</span>
        <span className="text-[44px] leading-none font-semibold text-ink">{queue.prescriptions.length}</span>
        <span className="text-sm font-semibold text-berry-dark">Open the review queue →</span>
      </Link>
      <Link href="/admin/catalogue" className={`${cardClass} transition-colors hover:bg-petal`}>
        <span className="text-sm text-muted">Products listed</span>
        <span className="text-[44px] leading-none font-semibold text-ink">{catalogue.products.length}</span>
        <span className="text-sm text-muted">{lowStock} low on stock (5 or fewer)</span>
      </Link>
      <Link href="/admin/consults" className={`${cardClass} transition-colors hover:bg-petal`}>
        <span className="text-sm text-muted">Consults</span>
        <span className="text-[20px] font-semibold text-ink">Add consult times</span>
        <span className="text-sm font-semibold text-berry-dark">Open consult slots →</span>
      </Link>
    </div>
  );
}

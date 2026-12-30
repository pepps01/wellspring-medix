import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminLoading } from "@/components/admin/AdminLoading";
import { buttonClass } from "@/components/ui/button";
import { api } from "@/lib/api";
import { prescriptionLabel } from "@/lib/content";
import { formatDayTime } from "@/lib/format";
import { requireStaff } from "@/lib/staff";
import type { Prescription } from "@/lib/types";

export const metadata: Metadata = { title: "Prescriptions", robots: { index: false } };

const FILTERS: { value: string; label: string }[] = [
  { value: "", label: "Waiting for review" },
  { value: "requested", label: "Requested" },
  { value: "reviewing", label: "Reviewing" },
  { value: "approved", label: "Approved" },
  { value: "dispensed", label: "Dispensed" },
  { value: "delivered", label: "Delivered" },
  { value: "rejected", label: "Rejected" },
  { value: "cancelled", label: "Cancelled" },
];

export default function PrescriptionQueue(props: PageProps<"/admin/prescriptions">) {
  return (
    <Suspense fallback={<AdminLoading />}>
      <QueueContent {...props} />
    </Suspense>
  );
}

async function QueueContent(props: PageProps<"/admin/prescriptions">) {
  const { status } = await props.searchParams;
  const filter = FILTERS.some((f) => f.value === status) ? (status as string) : "";
  const { token } = await requireStaff("/admin/prescriptions");
  const { prescriptions } = await api<{ prescriptions: Prescription[] }>(
    `/admin/prescriptions${filter ? `?status=${filter}` : ""}`,
    { token },
  );

  return (
    <section className="flex flex-col gap-5">
      <nav aria-label="Filter by status">
        <ul className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <li key={f.value || "queue"}>
              <Link
                href={f.value ? `/admin/prescriptions?status=${f.value}` : "/admin/prescriptions"}
                aria-current={filter === f.value ? "page" : undefined}
                className={buttonClass(filter === f.value ? "ink" : "outline", "md")}
              >
                {f.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {prescriptions.length === 0 ? (
        <p className="rounded-[26px] bg-white p-6 text-muted">Nothing here right now.</p>
      ) : (
        <div className="overflow-x-auto rounded-[26px] bg-white">
          <table className="w-full min-w-[640px] text-left text-[15px]">
            <thead className="border-b border-line text-sm text-muted">
              <tr>
                <th className="px-5 py-3 font-semibold">Reference</th>
                <th className="px-5 py-3 font-semibold">Patient</th>
                <th className="px-5 py-3 font-semibold">Fulfilment</th>
                <th className="px-5 py-3 font-semibold">Received</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {prescriptions.map((p) => (
                <tr key={p.id}>
                  <td className="px-5 py-3 font-semibold text-text">#{p.reference}</td>
                  <td className="px-5 py-3">{p.patientName}</td>
                  <td className="px-5 py-3 capitalize">{p.fulfilment}</td>
                  <td className="px-5 py-3 text-muted">{formatDayTime(p.createdAt)}</td>
                  <td className="px-5 py-3">{prescriptionLabel[p.status]}</td>
                  <td className="px-5 py-3 text-right">
                    <Link href={`/admin/prescriptions/${p.id}`} className="font-semibold text-berry-dark hover:text-ink">
                      Open →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

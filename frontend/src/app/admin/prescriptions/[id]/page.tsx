import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminLoading } from "@/components/admin/AdminLoading";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/admin/ActionForm";
import { cardClass, inputClass, labelClass } from "@/components/admin/classes";
import { reviewPrescription, setPrescriptionStatus } from "@/actions/admin";
import { api, ApiError } from "@/lib/api";
import { prescriptionLabel } from "@/lib/content";
import { formatDayTime } from "@/lib/format";
import { requireStaff } from "@/lib/staff";
import type { Prescription, PrescriptionStatus } from "@/lib/types";

export const metadata: Metadata = { title: "Prescription", robots: { index: false } };

/** Every prescription is private and rendered per request, so this route is not prerendered. */
export const instant = false;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Next steps the API allows from each status (mirrors STATUS_TRANSITIONS in the backend). */
const NEXT: Partial<Record<PrescriptionStatus, { status: PrescriptionStatus; label: string }[]>> = {
  requested: [
    { status: "reviewing", label: "Start review" },
    { status: "cancelled", label: "Cancel" },
  ],
  reviewing: [{ status: "cancelled", label: "Cancel" }],
  approved: [
    { status: "dispensed", label: "Mark dispensed" },
    { status: "cancelled", label: "Cancel" },
  ],
  dispensed: [{ status: "delivered", label: "Mark delivered" }],
};

export default function PrescriptionDetail(props: PageProps<"/admin/prescriptions/[id]">) {
  return (
    <Suspense fallback={<AdminLoading />}>
      <DetailContent {...props} />
    </Suspense>
  );
}

async function DetailContent(props: PageProps<"/admin/prescriptions/[id]">) {
  const { id } = await props.params;
  if (!UUID.test(id)) notFound();
  const { token } = await requireStaff(`/admin/prescriptions/${id}`);

  let rx: Prescription;
  try {
    ({ prescription: rx } = await api<{ prescription: Prescription }>(`/prescriptions/${id}`, { token }));
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }

  const canReview = rx.status === "requested" || rx.status === "reviewing";

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1.2fr_1fr]">
      <section className={cardClass}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-semibold text-ink">#{rx.reference}</h2>
          <span className="rounded-full bg-petal px-3 py-1 text-sm font-semibold text-berry-dark">
            {prescriptionLabel[rx.status]}
          </span>
        </div>
        <dl className="grid gap-3 text-[15px] sm:grid-cols-2">
          <Field label="Patient" value={rx.patientName} />
          <Field label="Phone" value={rx.contactPhone} />
          <Field label="Fulfilment" value={rx.fulfilment} />
          <Field label="Received" value={formatDayTime(rx.createdAt)} />
          <Field label="Patient notes" value={rx.notes ?? "None"} wide />
          {rx.reviewNote && <Field label="Your last note to the patient" value={rx.reviewNote} wide />}
        </dl>
        <Link
          href={`/admin/prescriptions/${rx.id}/file`}
          target="_blank"
          rel="noreferrer"
          className="font-semibold text-berry-dark hover:text-ink"
        >
          Open uploaded prescription ({rx.file.mime}) →
        </Link>
      </section>

      <section className={cardClass}>
        <h2 className="text-xl font-semibold text-ink">Next steps</h2>

        {canReview && (
          <>
            <ActionForm action={reviewPrescription} submitLabel="Approve">
              <input type="hidden" name="id" value={rx.id} />
              <input type="hidden" name="decision" value="approve" />
              <label className={labelClass}>
                Note for the patient (optional)
                <textarea name="note" rows={2} maxLength={1000} className={inputClass} />
              </label>
            </ActionForm>

            <ActionForm action={reviewPrescription} submitLabel="Reject" variant="outline">
              <input type="hidden" name="id" value={rx.id} />
              <input type="hidden" name="decision" value="reject" />
              <label className={labelClass}>
                Reason for rejecting (shown to the patient)
                <textarea name="note" required minLength={3} rows={2} maxLength={1000} className={inputClass} />
              </label>
            </ActionForm>
          </>
        )}

        {(NEXT[rx.status] ?? []).map((step) => (
          <ActionForm
            key={step.status}
            action={setPrescriptionStatus}
            submitLabel={step.label}
            variant={step.status === "cancelled" ? "outline" : "ink"}
          >
            <input type="hidden" name="id" value={rx.id} />
            <input type="hidden" name="status" value={step.status} />
          </ActionForm>
        ))}

        {!canReview && (NEXT[rx.status] ?? []).length === 0 && (
          <p className="text-muted">No further steps for this prescription.</p>
        )}
      </section>
    </div>
  );
}

function Field({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-medium text-text">{value}</dd>
    </div>
  );
}

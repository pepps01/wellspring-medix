"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useState, useTransition } from "react";
import { uploadPrescription } from "@/actions/prescription";
import { CameraIcon, CheckIcon, CloseIcon, FileTextIcon, FileUploadIcon } from "@/components/icons";
import { buttonClass } from "@/components/ui/button";

const MAX_BYTES = 10 * 1024 * 1024;
const ACCEPT = "image/jpeg,image/png,image/heic,image/heif,application/pdf";

/** Some browsers leave HEIC photos without a MIME type, so fall back to the extension. */
function looksAllowed(file: File) {
  if (ACCEPT.split(",").includes(file.type)) return true;
  return file.type === "" && /\.(heic|heif)$/i.test(file.name);
}

type Props = { defaultName?: string; defaultPhone?: string };

export function UploadForm({ defaultName = "", defaultPhone = "" }: Props) {
  const ids = useId();
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [reference, setReference] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fulfilment, setFulfilment] = useState<"delivery" | "pickup">("delivery");

  // Object URLs must be revoked or they leak for the life of the page.
  useEffect(() => {
    if (!file || !file.type.startsWith("image/")) return;
    const url = URL.createObjectURL(file);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- preview tracks the chosen file
    setPreview(url);
    return () => {
      URL.revokeObjectURL(url);
      setPreview(null);
    };
  }, [file]);

  function choose(next: File | undefined) {
    setError(null);
    if (!next) return;
    if (next.size > MAX_BYTES) {
      setError("That file is over 10 MB. Try a smaller photo or a PDF.");
      return;
    }
    if (!looksAllowed(next)) {
      setError("Please upload a JPG, PNG, HEIC photo or a PDF.");
      return;
    }
    setFile(next);
  }

  if (reference) {
    return (
      <div role="status" className="flex flex-col items-start gap-4 rounded-[var(--radius-panel)] bg-white p-8">
        <span className="flex size-12 items-center justify-center rounded-full bg-berry text-white">
          <CheckIcon />
        </span>
        <h2 className="text-[28px] font-semibold text-ink">Prescription received</h2>
        <p className="text-[17px] leading-relaxed text-muted">
          Your reference is <strong className="text-text">{reference}</strong>. A pharmacist will review it shortly and
          we&apos;ll let you know when it&apos;s {fulfilment === "delivery" ? "on its way" : "ready to collect"}.
        </p>
        <div className="flex flex-wrap gap-2">
          <Link href="/account" className={buttonClass("ink")}>
            Follow it in my account
          </Link>
          <button
            type="button"
            className={buttonClass("outline")}
            onClick={() => {
              setFile(null);
              setReference(null);
            }}
          >
            Upload another
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-6 rounded-[var(--radius-panel)] bg-white p-6 sm:p-8"
      onSubmit={(e) => {
        e.preventDefault();
        if (!file) {
          setError("Add a photo or PDF of your prescription first.");
          return;
        }
        const form = new FormData(e.currentTarget);
        form.set("file", file);
        setSubmitError(null);
        startTransition(async () => {
          const result = await uploadPrescription(form);
          if (result.ok) setReference(result.data.reference);
          else if (result.signIn) router.push(`/signin?next=${encodeURIComponent(pathname)}`);
          else setSubmitError(result.error);
        });
      }}
    >
      <div className="flex flex-col gap-2">
        <span id={`${ids}-label`} className="text-sm font-semibold tracking-wide text-ink uppercase">
          Prescription
        </span>
        {file ? (
          <div className="flex items-center gap-4 rounded-[var(--radius-card)] border border-line p-3">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element -- local object URL preview
              <img src={preview} alt="Preview of your prescription" className="size-20 rounded-2xl object-cover" />
            ) : (
              <span className="flex size-20 items-center justify-center rounded-2xl bg-sky text-blue">
                <FileTextIcon size={32} />
              </span>
            )}
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate font-semibold text-text">{file.name}</span>
              <span className="text-sm text-subtle">{(file.size / 1024 / 1024).toFixed(1)} MB</span>
            </span>
            <button
              type="button"
              onClick={() => setFile(null)}
              aria-label="Remove file"
              className="flex size-11 items-center justify-center rounded-full text-subtle hover:bg-blush"
            >
              <CloseIcon />
            </button>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex cursor-pointer flex-col items-center gap-2 rounded-[var(--radius-card)] border-2 border-dashed border-line bg-blush px-4 py-8 text-center hover:border-berry focus-within:border-berry">
              <span className="flex size-12 items-center justify-center rounded-full bg-petal text-berry-dark">
                <FileUploadIcon />
              </span>
              <span className="font-semibold text-text">Choose a file</span>
              <span className="text-sm text-subtle">JPG, PNG, HEIC or PDF · up to 10 MB</span>
              <input
                type="file"
                accept={ACCEPT}
                aria-labelledby={`${ids}-label`}
                className="sr-only"
                onChange={(e) => choose(e.target.files?.[0])}
              />
            </label>
            <label className="flex cursor-pointer flex-col items-center gap-2 rounded-[var(--radius-card)] border-2 border-dashed border-line bg-blush px-4 py-8 text-center hover:border-berry focus-within:border-berry">
              <span className="flex size-12 items-center justify-center rounded-full bg-sky text-blue">
                <CameraIcon />
              </span>
              <span className="font-semibold text-text">Take a photo</span>
              <span className="text-sm text-subtle">Opens your camera on mobile</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                aria-label="Take a photo of your prescription"
                className="sr-only"
                onChange={(e) => choose(e.target.files?.[0])}
              />
            </label>
          </div>
        )}
        {error && (
          <p role="alert" className="text-sm font-medium text-berry-dark">
            {error}
          </p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${ids}-name`} className="font-medium text-text">
            Patient name
          </label>
          <input
            id={`${ids}-name`}
            name="patientName"
            defaultValue={defaultName}
            required
            autoComplete="name"
            className="min-h-12 rounded-2xl border border-line bg-white px-4 text-base outline-none focus:border-berry"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${ids}-phone`} className="font-medium text-text">
            Phone number
          </label>
          <input
            id={`${ids}-phone`}
            name="contactPhone"
            defaultValue={defaultPhone}
            type="tel"
            required
            autoComplete="tel"
            className="min-h-12 rounded-2xl border border-line bg-white px-4 text-base outline-none focus:border-berry"
          />
        </div>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-medium text-text">How would you like to receive it?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {(
            [
              { id: "delivery", title: "Deliver to me", detail: "Fee shown by zone at checkout" },
              { id: "pickup", title: "Collect in store", detail: "We'll text when it's ready" },
            ] as const
          ).map((o) => (
            <label
              key={o.id}
              className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-4 ${
                fulfilment === o.id ? "border-berry bg-petal" : "border-line hover:border-berry"
              }`}
            >
              <input
                type="radio"
                name="fulfilment"
                value={o.id}
                checked={fulfilment === o.id}
                onChange={() => setFulfilment(o.id)}
                className="size-5 accent-berry"
              />
              <span className="flex flex-col">
                <span className="font-semibold text-text">{o.title}</span>
                <span className="text-sm text-subtle">{o.detail}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${ids}-notes`} className="font-medium text-text">
          Anything we should know? <span className="font-normal text-subtle">(optional)</span>
        </label>
        <textarea
          id={`${ids}-notes`}
          name="notes"
          rows={3}
          placeholder="Allergies, a preferred brand, or questions for the pharmacist"
          className="rounded-2xl border border-line bg-white px-4 py-3 text-base outline-none focus:border-berry"
        />
      </div>

      <label className="flex items-start gap-3 text-[15px] text-muted">
        <input type="checkbox" name="consent" required className="mt-1 size-5 shrink-0 accent-berry" />
        I consent to Wellspring-Medix storing this prescription and my health details to dispense my medicines.
      </label>

      {submitError && (
        <p role="alert" className="text-sm font-medium text-berry-dark">
          {submitError}
        </p>
      )}

      <button type="submit" disabled={pending} className={buttonClass("primary", "lg", "w-full sm:w-auto sm:self-start")}>
        {pending ? "Sending…" : "Send to pharmacist"}
      </button>
    </form>
  );
}

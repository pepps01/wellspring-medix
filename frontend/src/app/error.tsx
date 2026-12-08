"use client";

import Link from "next/link";
import { buttonClass } from "@/components/ui/button";

/** Shown when a page can't load its data (for example, the API is unreachable). */
export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-start gap-5 px-6 pt-16 pb-20">
      <h1 className="text-[36px] leading-tight font-semibold text-ink">We couldn&apos;t load this page</h1>
      <p className="text-lg leading-relaxed text-muted">
        This is usually brief. Please try again — and if you need medicines urgently, call or visit the pharmacy.
      </p>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={reset} className={buttonClass("primary", "lg")}>
          Try again
        </button>
        <Link href="/" className={buttonClass("outline", "lg")}>
          Go home
        </Link>
      </div>
    </div>
  );
}

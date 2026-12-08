"use client";

import { useState } from "react";
import { buttonClass } from "@/components/ui/button";

export function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <code className="rounded-2xl bg-white px-5 py-3 text-xl font-semibold tracking-wider text-ink">{code}</code>
      <button
        type="button"
        className={buttonClass("ink")}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          } catch {
            /* clipboard blocked: the code stays visible to copy by hand */
          }
        }}
      >
        {copied ? "Copied" : "Copy code"}
      </button>
      <span aria-live="polite" className="sr-only">
        {copied ? "Referral code copied" : ""}
      </span>
    </div>
  );
}

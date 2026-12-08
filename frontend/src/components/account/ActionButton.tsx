"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { ActionResult } from "@/lib/types";

type Props = {
  /** A Server Action with its arguments already bound. */
  action: () => Promise<ActionResult>;
  label: string;
  pendingLabel: string;
  confirm?: string;
  className?: string;
};

/** Runs a Server Action, then refreshes the page's server data. */
export function ActionButton({ action, label, pendingLabel, confirm, className }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={pending}
        className={className ?? "text-sm font-semibold text-berry-dark hover:text-ink disabled:opacity-50"}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          setError(null);
          startTransition(async () => {
            const result = await action();
            if (result.ok) router.refresh();
            else setError(result.error);
          });
        }}
      >
        {pending ? pendingLabel : label}
      </button>
      {error && (
        <span role="alert" className="max-w-56 text-right text-xs text-berry-dark">
          {error}
        </span>
      )}
    </span>
  );
}

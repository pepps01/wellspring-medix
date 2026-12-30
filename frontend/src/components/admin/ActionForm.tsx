"use client";

import { useActionState, type ReactNode } from "react";
import { buttonClass } from "@/components/ui/button";
import type { ActionResult } from "@/lib/types";

type Props = {
  action: (prev: ActionResult | null, formData: FormData) => Promise<ActionResult>;
  submitLabel: string;
  pendingLabel?: string;
  variant?: "primary" | "outline" | "ink";
  children: ReactNode;
  className?: string;
};

/** A form that runs a Server Action and shows its success or error message inline. */
export function ActionForm({ action, submitLabel, pendingLabel = "Saving…", variant = "primary", children, className }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className={className}>
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className={buttonClass(variant)}>
          {pending ? pendingLabel : submitLabel}
        </button>
        {state?.ok && (
          <span role="status" className="text-sm text-muted">
            Saved.
          </span>
        )}
        {state && !state.ok && (
          <span role="alert" className="text-sm font-medium text-berry-dark">
            {state.error}
          </span>
        )}
      </div>
    </form>
  );
}

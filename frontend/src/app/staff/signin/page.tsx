import type { Metadata } from "next";
import { Suspense } from "react";
import { staffSignIn } from "@/actions/staff";
import { ActionForm } from "@/components/admin/ActionForm";
import { inputClass, labelClass } from "@/components/admin/classes";
import { safeReturnPath } from "@/lib/session";

export const metadata: Metadata = {
  title: "Staff sign in",
  robots: { index: false },
};

export default function StaffSignInPage(props: PageProps<"/staff/signin">) {
  return (
    <Suspense fallback={<div className="mx-auto h-80 max-w-md animate-pulse px-6 pt-12" aria-busy="true" />}>
      <StaffSignInForm {...props} />
    </Suspense>
  );
}

async function StaffSignInForm(props: PageProps<"/staff/signin">) {
  const { next } = await props.searchParams;
  const nextPath = safeReturnPath(next, "/admin");

  return (
    <div className="mx-auto flex max-w-md flex-col gap-6 px-6 pt-12 pb-16">
      <div className="flex flex-col gap-2">
        <h1 className="text-[36px] leading-tight font-semibold tracking-tight text-ink">Staff sign in</h1>
        <p className="text-[15px] text-muted">
          For pharmacists and admins. Patients sign in with a one-time code on the{" "}
          <a href="/signin" className="font-semibold text-berry-dark hover:text-ink">
            sign-in page
          </a>
          .
        </p>
      </div>
      <div className="rounded-[26px] bg-white p-6 sm:p-8">
        <ActionForm action={staffSignIn} submitLabel="Sign in">
          <input type="hidden" name="next" value={nextPath} />
          <label className={labelClass}>
            Email
            <input name="email" type="email" autoComplete="username" required className={inputClass} />
          </label>
          <label className={labelClass}>
            Password
            <input name="password" type="password" autoComplete="current-password" required className={inputClass} />
          </label>
        </ActionForm>
      </div>
    </div>
  );
}

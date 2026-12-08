"use client";

import { useSearchParams } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { requestCode, verifyCode } from "@/actions/auth";
import { buttonClass } from "@/components/ui/button";

const inputClass = "min-h-12 rounded-2xl border border-line bg-white px-4 text-base outline-none focus:border-berry";

export function SignInForm() {
  const ids = useId();
  const next = useSearchParams().get("next") ?? "/account";
  const [pending, startTransition] = useTransition();
  const [step, setStep] = useState<"contact" | "code">("contact");
  const [contact, setContact] = useState("");
  const [channel, setChannel] = useState<"email" | "phone">("email");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function send() {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const result = await requestCode(contact);
      if (!result.ok) return setError(result.error);
      setChannel(result.data.channel);
      if (step === "code") setNotice("We've sent a new code.");
      setStep("code");
    });
  }

  if (step === "contact") {
    return (
      <form
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${ids}-contact`} className="font-medium text-text">
            Email or phone number
          </label>
          <input
            id={`${ids}-contact`}
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            required
            autoComplete="username"
            inputMode="email"
            placeholder="ada@example.com or 0803 123 4567"
            className={inputClass}
          />
        </div>
        {error && (
          <p role="alert" className="text-sm font-medium text-berry-dark">
            {error}
          </p>
        )}
        <button type="submit" disabled={pending} className={buttonClass("primary", "lg", "w-full")}>
          {pending ? "Sending…" : "Send me a code"}
        </button>
        <p className="text-sm text-subtle">
          New to Wellspring-Medix? The same code creates your account — no password needed.
        </p>
      </form>
    );
  }

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        setError(null);
        setNotice(null);
        startTransition(async () => {
          // On success the action redirects, so only failures come back here.
          const result = await verifyCode({
            contact,
            code: String(form.get("code") ?? ""),
            firstName: String(form.get("firstName") ?? ""),
            referralCode: String(form.get("referralCode") ?? ""),
            next,
          });
          if (!result.ok) setError(result.error);
        });
      }}
    >
      <p className="text-[17px] leading-relaxed text-muted">
        We sent a 6-digit code {channel === "phone" ? "by text" : "by email"} to{" "}
        <strong className="text-text">{contact}</strong>. It expires in 10 minutes.
      </p>
      {process.env.NODE_ENV !== "production" && (
        <p className="rounded-2xl bg-sky p-3 text-sm text-[#0b4f7c]">
          Development: the code is printed in the API server&apos;s log.
        </p>
      )}
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${ids}-code`} className="font-medium text-text">
          Code
        </label>
        <input
          id={`${ids}-code`}
          name="code"
          required
          autoFocus
          autoComplete="one-time-code"
          inputMode="numeric"
          pattern="\s*\d{3}\s*\d{3}\s*"
          maxLength={8}
          className={`${inputClass} text-xl tracking-[0.3em]`}
        />
      </div>

      <details className="rounded-2xl bg-blush p-4">
        <summary className="cursor-pointer font-medium text-text">New here? Add your name or a friend&apos;s code</summary>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${ids}-first`} className="font-medium text-text">
              First name
            </label>
            <input id={`${ids}-first`} name="firstName" autoComplete="given-name" maxLength={80} className={inputClass} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${ids}-ref`} className="font-medium text-text">
              Referral code
            </label>
            <input
              id={`${ids}-ref`}
              name="referralCode"
              autoCapitalize="characters"
              maxLength={20}
              placeholder="WM-…"
              className={inputClass}
            />
          </div>
        </div>
      </details>

      {error && (
        <p role="alert" className="text-sm font-medium text-berry-dark">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="text-sm font-medium text-text">
          {notice}
        </p>
      )}
      <button type="submit" disabled={pending} className={buttonClass("primary", "lg", "w-full")}>
        {pending ? "Checking…" : "Sign in"}
      </button>
      <div className="flex flex-wrap justify-between gap-2 text-sm font-medium">
        <button type="button" disabled={pending} onClick={send} className="text-berry-dark underline hover:text-ink">
          Send a new code
        </button>
        <button
          type="button"
          onClick={() => {
            setStep("contact");
            setError(null);
            setNotice(null);
          }}
          className="text-subtle underline hover:text-ink"
        >
          Use a different email or phone
        </button>
      </div>
    </form>
  );
}

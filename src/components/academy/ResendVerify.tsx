"use client";
import { useActionState } from "react";
import { resendVerification, type FormState } from "@/app/academy/actions";

export function ResendVerify({ email }: { email: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(() => resendVerification(), undefined);
  return (
    <form action={action} className="card border-amber-400/30 bg-amber-400/5 p-4 text-sm">
      <p className="font-semibold text-amber-200">Confirm your email to open your courses</p>
      <p className="mt-1 text-muted">We sent a link to <b className="text-white">{email}</b>. Check spam/promotions too.</p>
      <button disabled={pending} className="btn-secondary mt-3 !py-2">{pending ? "Sending…" : "Resend email"}</button>
      {state?.ok && <p className="mt-2 text-emerald-300">{state.ok}</p>}
      {state?.error && <p className="mt-2 text-red-300">{state.error}</p>}
    </form>
  );
}

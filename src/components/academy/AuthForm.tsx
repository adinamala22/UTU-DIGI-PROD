"use client";
import { useActionState } from "react";
import type { FormState } from "@/app/academy/actions";

type FieldDef = { name: string; label: string; type?: string; autoComplete?: string; placeholder?: string; required?: boolean; defaultValue?: string };

export function AuthForm({
  action, fields, submit, hidden = {}, footer,
}: {
  action: (s: FormState, fd: FormData) => Promise<FormState>;
  fields: FieldDef[];
  submit: string;
  hidden?: Record<string, string>;
  footer?: React.ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="space-y-4">
      {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {fields.map((f) => (
        <label key={f.name} className="block">
          <span className="label">{f.label}</span>
          <input
            name={f.name} type={f.type ?? "text"} autoComplete={f.autoComplete} placeholder={f.placeholder}
            required={f.required ?? true} defaultValue={state?.values?.[f.name] ?? f.defaultValue} className="input !py-3 !text-base"
          />
        </label>
      ))}
      {state?.error && <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{state.error}</p>}
      {state?.ok && <p role="status" className="rounded-lg bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">{state.ok}</p>}
      <button disabled={pending} className="btn-primary w-full !py-3 !text-base disabled:opacity-60">{pending ? "Please wait…" : submit}</button>
      {footer}
    </form>
  );
}

export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section className="mx-auto max-w-md px-4 py-12">
      <div className="card p-6 sm:p-8">
        <h1 className="font-display text-2xl font-black text-white">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </div>
    </section>
  );
}

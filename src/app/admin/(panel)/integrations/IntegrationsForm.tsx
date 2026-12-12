"use client";
import { useActionState } from "react";
import { saveIntegrations, testIntegration } from "../../academy-actions";

type F = { name: string; label: string; secret: boolean; help?: string; placeholder?: string; source: "admin" | "env" | "none"; preview: string };

const badge = { admin: "bg-emerald-500/15 text-emerald-300", env: "bg-sky-500/15 text-sky-300", none: "bg-white/5 text-muted" };
const badgeText = { admin: "set in admin", env: "from server env", none: "not set" };

export function IntegrationsForm({ fields }: { fields: F[] }) {
  const [state, action, pending] = useActionState(saveIntegrations, undefined);
  return (
    <form action={action} className="space-y-3" autoComplete="off">
      <div className="grid gap-3 sm:grid-cols-2">
        {fields.map((f) => (
          <label key={f.name} className="block">
            <span className="label flex items-center gap-2">
              {f.label}
              <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${badge[f.source]}`}>{badgeText[f.source]}</span>
            </span>
            <input
              name={f.name}
              type={f.secret ? "password" : "text"}
              autoComplete={f.secret ? "new-password" : "off"}
              placeholder={f.preview || f.placeholder || ""}
              className="input"
              aria-label={f.label}
            />
            {f.help && <span className="mt-1 block text-xs text-muted">{f.help}</span>}
          </label>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <button disabled={pending} className="btn-primary !py-2">{pending ? "Saving…" : "Save"}</button>
        {state?.ok && <span className="text-sm text-emerald-300">{state.ok}</span>}
        {state?.error && <span role="alert" className="text-sm text-red-300">{state.error}</span>}
      </div>
    </form>
  );
}

export function TestButton({ what }: { what: string }) {
  const [state, action, pending] = useActionState(testIntegration, undefined);
  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="what" value={what} />
      <button disabled={pending} className="btn-secondary !py-1.5 text-xs">{pending ? "Testing…" : `Test ${what}`}</button>
      {state?.ok && <span className="max-w-xs text-xs text-emerald-300">{state.ok}</span>}
      {state?.error && <span className="max-w-xs text-xs text-red-300">{state.error}</span>}
    </form>
  );
}

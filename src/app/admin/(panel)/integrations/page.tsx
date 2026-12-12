import { PageHeader, Panel } from "@/components/admin/ui";
import { loadSecrets, SECRET_GROUPS, secretStatus } from "@/lib/secrets";
import { IntegrationsForm, TestButton } from "./IntegrationsForm";

export const dynamic = "force-dynamic";

const TESTS: Record<string, string> = { razorpay: "razorpay", email: "email" };

export default async function IntegrationsPage() {
  await loadSecrets(true);
  const appUrl = (process.env.APP_URL || "").replace(/\/$/, "");
  const groups = SECRET_GROUPS.map((g) => ({ ...g, fields: g.fields.map((f) => ({ ...f, ...secretStatus(f.name) })) }));
  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        title="Integrations & keys"
        description="Payment, email, video and stats keys. Saved encrypted in the database and live within 30 seconds: no redeploy. Values are never shown again; type a new one to replace it, or a single - to clear it."
      />
      <Panel title="Webhook URLs to paste in the gateway dashboards">
        <ul className="space-y-1 text-sm">
          <li className="text-white">Razorpay: <code className="select-all">{appUrl}/api/webhooks/razorpay</code></li>
          <li className="text-white">YouPI: <code className="select-all">{appUrl}/api/webhooks/youpi</code></li>
        </ul>
        <p className="mt-2 text-xs text-muted">Then pick which gateways show at checkout in Settings &amp; payments.</p>
      </Panel>
      {groups.map((g) => (
        <Panel key={g.id} title={g.title} actions={TESTS[g.id] ? <TestButton what={TESTS[g.id]} /> : undefined}>
          <p className="mb-4 text-sm text-muted">{g.intro}</p>
          <IntegrationsForm fields={g.fields} />
          {g.id === "video" && <div className="mt-3 flex gap-2"><TestButton what="bunny" /><TestButton what="aws" /></div>}
        </Panel>
      ))}
    </div>
  );
}

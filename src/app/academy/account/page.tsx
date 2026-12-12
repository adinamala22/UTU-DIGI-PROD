import { db } from "@/lib/db";
import { requireStudent } from "@/lib/academy/auth";
import { AuthForm } from "@/components/academy/AuthForm";
import { changePassword, signOutOtherDevices } from "../actions";

export const metadata = { title: "Account", robots: { index: false } };

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const { student, sessionId } = await requireStudent("/academy/account");
  const { done } = await searchParams;
  const sessions = await db.studentSession.findMany({ where: { studentId: student.id, revokedAt: null }, orderBy: { lastSeenAt: "desc" } });
  return (
    <section className="mx-auto max-w-2xl space-y-6 px-4 py-10">
      <h1 className="font-display text-3xl font-black text-white">Account</h1>
      <div className="card p-6 text-sm">
        <p className="text-white">{student.name}</p>
        <p className="text-muted">{student.email} · {student.phone}</p>
      </div>
      <div className="card p-6">
        <h2 className="font-bold text-white">Devices signed in ({sessions.length}/2)</h2>
        {done && <p className="mt-2 text-sm text-emerald-300">Other devices were signed out.</p>}
        <ul className="mt-3 divide-y divide-white/5 text-sm">
          {sessions.map((s) => (
            <li key={s.id} className="py-2">
              <span className="text-white">{s.id === sessionId ? "This device" : (s.userAgent ?? "Unknown device").slice(0, 70)}</span>
              <span className="block text-xs text-muted">Last active {s.lastSeenAt.toLocaleString("en-IN")}</span>
            </li>
          ))}
        </ul>
        {sessions.length > 1 && <form action={signOutOtherDevices}><button className="btn-secondary mt-4">Sign out other devices</button></form>}
      </div>
      <div className="card p-6">
        <h2 className="mb-4 font-bold text-white">Change password</h2>
        <AuthForm
          action={changePassword}
          submit="Change password"
          fields={[
            { name: "current", label: "Current password", type: "password", autoComplete: "current-password" },
            { name: "password", label: "New password (min 10 characters)", type: "password", autoComplete: "new-password" },
          ]}
        />
      </div>
    </section>
  );
}

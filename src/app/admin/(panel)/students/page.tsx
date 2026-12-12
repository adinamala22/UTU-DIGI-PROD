import { db } from "@/lib/db";
import { PageHeader, Panel } from "@/components/admin/ui";
import { setStudentDisabled, signOutStudent } from "../../academy-actions";

export const dynamic = "force-dynamic";

/** Students + leak signals: many IPs / devices in 7 days = possible shared login. */
export default async function StudentsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const since = new Date(Date.now() - 7 * 86400_000);
  const students = await db.student.findMany({
    where: q ? { OR: [{ email: { contains: q, mode: "insensitive" } }, { name: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }] } : {},
    include: {
      enrollments: { where: { revoked: false }, include: { course: { select: { title: true } } } },
      sessions: { where: { revokedAt: null }, select: { id: true } },
      playbacks: { where: { createdAt: { gte: since } }, select: { ip: true, userAgent: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  const rows = students.map((s) => ({
    ...s,
    ips: new Set(s.playbacks.map((p) => p.ip)).size,
    agents: new Set(s.playbacks.map((p) => p.userAgent)).size,
  }));
  return (
    <div className="max-w-5xl space-y-6">
      <PageHeader title="Students" description="Flag = 4+ IPs or 4+ browsers in 7 days: likely a shared login. Revoke from the course page, or disable here." />
      <form className="flex gap-2"><input name="q" defaultValue={q} placeholder="Search email, name, phone" className="input flex-1" /><button className="btn-secondary">Search</button></form>
      <Panel>
        <ul className="divide-y divide-white/5 text-sm">
          {rows.map((s) => {
            const flag = s.ips >= 4 || s.agents >= 4;
            return (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className={s.disabledAt ? "text-muted line-through" : "text-white"}>
                    {flag && <span className="mr-2 rounded bg-red-500/20 px-1.5 py-0.5 text-xs font-bold text-red-300">CHECK</span>}
                    {s.name} · {s.email} · {s.phone}
                  </p>
                  <p className="text-xs text-muted">
                    {s.enrollments.map((e) => e.course.title).join(", ") || "no courses"} · {s.sessions.length} devices · {s.ips} IPs / {s.agents} browsers (7 d) · {s.emailVerifiedAt ? "verified" : "unverified"}
                  </p>
                </div>
                <div className="flex gap-2">
                  <form action={signOutStudent}><input type="hidden" name="id" value={s.id} /><button className="btn-secondary !py-1">Sign out all</button></form>
                  <form action={setStudentDisabled}>
                    <input type="hidden" name="id" value={s.id} /><input type="hidden" name="disable" value={s.disabledAt ? "0" : "1"} />
                    <button className={s.disabledAt ? "btn-secondary !py-1" : "btn-danger !py-1"}>{s.disabledAt ? "Enable" : "Disable"}</button>
                  </form>
                </div>
              </li>
            );
          })}
        </ul>
      </Panel>
    </div>
  );
}

import Link from "next/link";
import { db } from "@/lib/db";
import { requireStudent } from "@/lib/academy/auth";
import { ResendVerify } from "@/components/academy/ResendVerify";

export const metadata = { title: "My courses", robots: { index: false } };

export default async function MyCourses() {
  const { student } = await requireStudent("/academy/my-courses");
  const enrollments = await db.enrollment.findMany({
    where: { studentId: student.id, revoked: false },
    include: { course: { include: { modules: { include: { lessons: { select: { id: true } } } } } } },
    orderBy: { createdAt: "desc" },
  });
  const done = await db.lessonProgress.findMany({ where: { studentId: student.id, completedAt: { not: null } }, select: { lessonId: true } });
  const doneSet = new Set(done.map((d) => d.lessonId));
  return (
    <section className="mx-auto max-w-5xl space-y-6 px-4 py-10">
      <h1 className="font-display text-3xl font-black text-white">Hi {student.name.split(" ")[0]} 👋</h1>
      {!student.emailVerifiedAt && <ResendVerify email={student.email} />}
      {enrollments.length === 0 ? (
        <div className="card p-6 text-muted">
          <p>No courses yet. If you just paid, wait a minute and refresh. Payment confirmations can take up to 2 minutes.</p>
          <Link href="/academy" className="btn-primary mt-4">Browse courses</Link>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2">
          {enrollments.map(({ course }) => {
            const ids = course.modules.flatMap((m) => m.lessons.map((l) => l.id));
            const pct = ids.length ? Math.round((ids.filter((i) => doneSet.has(i)).length / ids.length) * 100) : 0;
            return (
              <Link key={course.id} href={`/academy/learn/${course.slug}`} className="card overflow-hidden p-0 transition hover:-translate-y-1">
                {course.coverUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={course.coverUrl} alt="" className="aspect-video w-full object-cover" />
                )}
                <div className="p-5">
                  <h2 className="font-bold text-white">{course.title}</h2>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-brand" style={{ width: `${pct}%` }} /></div>
                  <p className="mt-2 text-xs text-muted">{pct}% complete · {ids.length} lessons</p>
                  <span className="btn-primary mt-4 w-full">{pct ? "Continue" : "Start course"}</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}

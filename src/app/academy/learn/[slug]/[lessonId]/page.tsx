import { loadSecrets } from "@/lib/secrets";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import ReactMarkdown from "react-markdown";
import { CheckCircle2, ChevronLeft, ChevronRight, Download, Lock, MessageCircleQuestion, PlayCircle } from "lucide-react";
import { db } from "@/lib/db";
import { currentStudent } from "@/lib/academy/auth";
import { lessonAccess, unlockDate } from "@/lib/academy/access";
import { playbackFor } from "@/lib/academy/video";
import { fmtDuration } from "@/lib/academy/catalog";
import { SecurePlayer } from "@/components/academy/SecurePlayer";
import { MarkComplete } from "@/components/academy/MarkComplete";
import { ResendVerify } from "@/components/academy/ResendVerify";

export const metadata = { title: "Lesson", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function LessonPage({ params }: { params: Promise<{ slug: string; lessonId: string }> }) {
  await loadSecrets();
  const { slug, lessonId } = await params;
  const here = `/academy/learn/${slug}/${lessonId}`;
  const me = await currentStudent();
  const a = await lessonAccess(me?.student ?? null, lessonId);
  if (!a.ok && a.status === 404) notFound();
  if (!a.ok && a.status === 401) redirect(`/academy/login?next=${encodeURIComponent(here)}`);
  if (a.ok && a.lesson.module.course.slug !== slug) notFound();

  const course = await db.course.findUnique({
    where: { slug },
    include: {
      modules: { orderBy: { sortOrder: "asc" }, include: { lessons: { orderBy: { sortOrder: "asc" }, select: { id: true, title: true, durationSec: true, isPreview: true } } } },
      resources: { where: { lessonId: null } },
    },
  });
  if (!course) notFound();
  const enrollment = me
    ? await db.enrollment.findUnique({ where: { studentId_courseId: { studentId: me.student.id, courseId: course.id } } })
    : null;
  const enrolled = !!enrollment && !enrollment.revoked;
  if (!a.ok && a.reason === "You are not enrolled in this course") redirect(`/academy/course/${slug}`);

  const progress = me ? await db.lessonProgress.findMany({ where: { studentId: me.student.id } }) : [];
  const doneSet = new Set(progress.filter((p) => p.completedAt).map((p) => p.lessonId));
  const flat = course.modules.flatMap((m) => m.lessons);
  const idx = flat.findIndex((l) => l.id === lessonId);
  const prev = flat[idx - 1];
  const next = flat[idx + 1];
  const lessonResources = a.ok ? await db.resource.findMany({ where: { lessonId } }) : [];
  const mine = progress.find((p) => p.lessonId === lessonId);
  const doneCount = flat.filter((l) => doneSet.has(l.id)).length;
  const pct = flat.length ? Math.round((doneCount / flat.length) * 100) : 0;
  const nextHref = next ? `/academy/learn/${slug}/${next.id}` : null;

  return (
    <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[1fr_340px]">
      <div className="min-w-0 space-y-5">
        {me && !me.student.emailVerifiedAt && <ResendVerify email={me.student.email} />}
        {a.ok ? (
          <SecurePlayer
            key={lessonId}
            lessonId={lessonId}
            playback={playbackFor(a.lesson)}
            watermark={me ? [me.student.email, `${me.student.phone ?? ""} · ID ${me.student.id.slice(-8)}`] : null}
            startAt={mine?.completedAt ? 0 : (mine?.secondsWatched ?? 0)}
            trackProgress={!!me && enrolled}
            next={next && nextHref ? { href: nextHref, title: next.title } : null}
          />
        ) : (
          <div className="flex aspect-video flex-col items-center justify-center gap-2 rounded-2xl bg-black/60 p-6 text-center">
            <Lock className="h-8 w-8 text-muted" />
            <p className="text-white">{a.reason}</p>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-2xl font-black text-white">{flat[idx]?.title}</h1>
          {a.ok && enrolled && nextHref && doneSet.has(lessonId) && <span className="flex items-center gap-2 text-sm text-success"><CheckCircle2 className="h-4 w-4" /> Completed</span>}
        </div>
        {a.ok && a.lesson.body && <div className="prose prose-invert max-w-none"><ReactMarkdown>{a.lesson.body}</ReactMarkdown></div>}
        {enrolled && [...lessonResources, ...course.resources].length > 0 && (
          <div className="card p-4">
            <h2 className="mb-2 font-bold text-white">Resources</h2>
            <p className="mb-3 text-xs text-muted">Files are stamped with your name and email. Please don&apos;t share them.</p>
            <ul className="space-y-2">
              {[...lessonResources, ...course.resources].map((r) => (
                <li key={r.id}><a href={`/api/learn/resource/${r.id}`} className="flex items-center gap-2 text-accent underline"><Download className="h-4 w-4" />{r.title}</a></li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex justify-between gap-3">
          {prev ? <Link className="btn-secondary" href={`/academy/learn/${slug}/${prev.id}`}><ChevronLeft className="h-4 w-4" /> Previous</Link> : <span />}
          {a.ok && enrolled
            ? <MarkComplete lessonId={lessonId} done={doneSet.has(lessonId)} nextHref={nextHref} />
            : nextHref && <Link className="btn-primary" href={nextHref}>Next <ChevronRight className="h-4 w-4" /></Link>}
        </div>
        {a.ok && enrolled && (
          <Link
            href={`/academy/community?ask=${encodeURIComponent(lessonId)}`}
            data-testid="ask-doubt"
            className="card flex items-center gap-3 p-4 text-sm text-white/85 transition hover:border-white/20"
          >
            <MessageCircleQuestion className="h-5 w-5 shrink-0 text-accent" />
            <span className="flex-1">Stuck on this lesson? <b className="text-white">Ask a doubt</b> in the community.</span>
            <ChevronRight className="h-4 w-4 text-muted" />
          </Link>
        )}
        {!enrolled && (
          <div className="card flex flex-wrap items-center justify-between gap-4 p-5">
            <p className="text-white">Liked this preview? Get the full course.</p>
            <Link href={`/academy/course/${slug}`} className="btn-cta">See the course</Link>
          </div>
        )}
      </div>

      <aside className="card h-fit max-h-[80vh] overflow-y-auto p-0 lg:sticky lg:top-20">
        <div className="border-b border-white/5 p-4">
          <p className="font-bold text-white">{course.title}</p>
          {enrolled && (
            <div data-testid="course-progress" className="mt-3">
              <div className="h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-brand transition-all" style={{ width: `${pct}%` }} /></div>
              <p className="mt-1.5 text-xs text-muted">{pct}% complete · {doneCount} of {flat.length} lessons</p>
            </div>
          )}
        </div>
        {course.modules.map((m, mi) => {
          const locked = enrolled && unlockDate(enrollment!.createdAt, m.unlockAfterDays) > new Date();
          const moduleDone = enrolled && m.lessons.length > 0 && m.lessons.every((l) => doneSet.has(l.id));
          return (
            <div key={m.id} className="border-b border-white/5">
              <p className="px-4 pt-3 text-xs font-bold uppercase tracking-wide text-muted">
                {moduleDone && <CheckCircle2 aria-label="Module complete" className="-mt-0.5 mr-1 inline h-3.5 w-3.5 text-success" />}
                Module {mi + 1}: {m.title}{locked && ` · unlocks ${unlockDate(enrollment!.createdAt, m.unlockAfterDays).toLocaleDateString("en-IN")}`}
              </p>
              <ul className="py-1">
                {m.lessons.map((l) => {
                  const canOpen = l.isPreview || (enrolled && !locked);
                  const Icon = doneSet.has(l.id) ? CheckCircle2 : canOpen ? PlayCircle : Lock;
                  const cls = `flex items-center gap-2 px-4 py-2 text-sm ${l.id === lessonId ? "bg-primary/20 text-white" : "text-white/80"}`;
                  const inner = (<><Icon className={`h-4 w-4 shrink-0 ${doneSet.has(l.id) ? "text-success" : "text-muted"}`} /><span className="flex-1">{l.title}</span>{l.durationSec > 0 && <span className="text-xs text-muted">{fmtDuration(l.durationSec)}</span>}</>);
                  return <li key={l.id}>{canOpen ? <Link href={`/academy/learn/${slug}/${l.id}`} className={`${cls} hover:bg-white/5`}>{inner}</Link> : <span className={`${cls} opacity-60`}>{inner}</span>}</li>;
                })}
              </ul>
            </div>
          );
        })}
      </aside>
    </div>
  );
}

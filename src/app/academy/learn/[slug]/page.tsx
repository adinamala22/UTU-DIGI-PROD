import { notFound, redirect } from "next/navigation";
import { requireStudent } from "@/lib/academy/auth";
import { courseForStudent, unlockDate } from "@/lib/academy/access";

/** Sends the student to their next unfinished, unlocked lesson. */
export default async function CourseStart({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { student } = await requireStudent(`/academy/learn/${slug}`);
  const data = await courseForStudent(student.id, slug);
  if (!data) notFound();
  if (!data.enrollment) redirect(`/academy/course/${slug}`);
  const done = new Set(data.progress.filter((p) => p.completedAt).map((p) => p.lessonId));
  const open = data.course.modules
    .filter((m) => unlockDate(data.enrollment!.createdAt, m.unlockAfterDays) <= new Date())
    .flatMap((m) => m.lessons);
  const next = open.find((l) => !done.has(l.id)) ?? open[0];
  if (!next) redirect("/academy/my-courses");
  redirect(`/academy/learn/${slug}/${next.id}`);
}

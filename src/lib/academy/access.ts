import "server-only";
import { db } from "../db";

export type LessonAccess =
  | { ok: true; lesson: NonNullable<Awaited<ReturnType<typeof loadLesson>>>; preview: boolean }
  | { ok: false; status: 401 | 403 | 404; reason: string };

const loadLesson = (lessonId: string) =>
  db.lesson.findUnique({ where: { id: lessonId }, include: { module: { include: { course: true } } } });

export function unlockDate(enrolledAt: Date, unlockAfterDays: number) {
  return new Date(enrolledAt.getTime() + unlockAfterDays * 86400_000);
}

/**
 * The one place that decides who may watch a lesson. Every video, key, progress and
 * resource endpoint calls this on the server.
 */
export async function lessonAccess(
  student: { id: string; emailVerifiedAt: Date | null } | null,
  lessonId: string,
): Promise<LessonAccess> {
  const lesson = await loadLesson(lessonId);
  if (!lesson) return { ok: false, status: 404, reason: "Lesson not found" };
  if (lesson.isPreview) return { ok: true, lesson, preview: true };
  if (!student) return { ok: false, status: 401, reason: "Please log in" };
  if (!student.emailVerifiedAt) return { ok: false, status: 403, reason: "Confirm your email first" };
  const enr = await db.enrollment.findUnique({
    where: { studentId_courseId: { studentId: student.id, courseId: lesson.module.courseId } },
  });
  if (!enr || enr.revoked) return { ok: false, status: 403, reason: "You are not enrolled in this course" };
  if (unlockDate(enr.createdAt, lesson.module.unlockAfterDays) > new Date()) {
    return { ok: false, status: 403, reason: "This module unlocks later" };
  }
  return { ok: true, lesson, preview: false };
}

export async function courseForStudent(studentId: string, slug: string) {
  const course = await db.course.findUnique({
    where: { slug },
    include: {
      modules: { orderBy: { sortOrder: "asc" }, include: { lessons: { orderBy: { sortOrder: "asc" } } } },
      resources: { where: { lessonId: null }, orderBy: { createdAt: "asc" } },
    },
  });
  if (!course) return null;
  const enrollment = await db.enrollment.findUnique({ where: { studentId_courseId: { studentId, courseId: course.id } } });
  const progress = await db.lessonProgress.findMany({
    where: { studentId, lessonId: { in: course.modules.flatMap((m) => m.lessons.map((l) => l.id)) } },
  });
  return { course, enrollment: enrollment && !enrollment.revoked ? enrollment : null, progress };
}

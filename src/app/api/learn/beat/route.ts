import { z } from "zod";
import { currentStudent } from "@/lib/academy/auth";
import { lessonAccess } from "@/lib/academy/access";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const schema = z.object({
  lessonId: z.string().min(1).max(40),
  claim: z.boolean().optional(),
  complete: z.boolean().optional(),
  position: z.number().min(0).max(86400).optional(),
  duration: z.number().min(0).max(86400).optional(),
});
const FRESH_MS = 75_000;

/**
 * Heartbeat every ~30 s while a lesson plays.
 *  - One stream at a time per account: a new device "claims" the stream; the old one is told to stop.
 *  - Saves progress (completed at 90%).
 */
export async function POST(req: Request) {
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return Response.json({ ok: false }, { status: 400 });
  const s = await currentStudent();
  if (!s) return Response.json({ ok: false, stop: true, reason: "Please log in again" }, { status: 401 });
  const a = await lessonAccess(s.student, p.data.lessonId);
  if (!a.ok) return Response.json({ ok: false, stop: true, reason: a.reason }, { status: a.status });

  if (p.data.complete) {
    const key = { studentId: s.student.id, lessonId: p.data.lessonId };
    await db.lessonProgress.upsert({ where: { studentId_lessonId: key }, create: { ...key, completedAt: new Date() }, update: { completedAt: new Date() } });
    return Response.json({ ok: true });
  }

  const st = await db.student.findUniqueOrThrow({ where: { id: s.student.id }, select: { streamSessionId: true, streamBeatAt: true } });
  const otherLive = st.streamSessionId && st.streamSessionId !== s.sessionId && st.streamBeatAt && Date.now() - st.streamBeatAt.getTime() < FRESH_MS;
  if (otherLive && !p.data.claim) {
    return Response.json({ ok: false, stop: true, reason: "Your account is playing a video on another device. Only one video can play at a time." });
  }
  await db.student.update({ where: { id: s.student.id }, data: { streamSessionId: s.sessionId, streamBeatAt: new Date() } });

  const { position = 0, duration = 0 } = p.data;
  if (position > 0) {
    const done = duration > 0 && position / duration >= 0.9;
    const prev = await db.lessonProgress.findUnique({ where: { studentId_lessonId: { studentId: s.student.id, lessonId: p.data.lessonId } } });
    await db.lessonProgress.upsert({
      where: { studentId_lessonId: { studentId: s.student.id, lessonId: p.data.lessonId } },
      create: { studentId: s.student.id, lessonId: p.data.lessonId, secondsWatched: Math.round(position), completedAt: done ? new Date() : null },
      update: { secondsWatched: Math.round(position), ...(done && !prev?.completedAt ? { completedAt: new Date() } : {}) },
    });
  }
  return Response.json({ ok: true });
}

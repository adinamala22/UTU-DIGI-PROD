import { loadSecrets } from "@/lib/secrets";
import { currentStudent } from "@/lib/academy/auth";
import { lessonAccess } from "@/lib/academy/access";
import { signedPlaylist, videoProvider } from "@/lib/academy/video";
import { db } from "@/lib/db";
import { clientIp } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ lessonId: string }> }) {
  await loadSecrets();
  const { lessonId } = await params;
  const s = await currentStudent();
  const a = await lessonAccess(s?.student ?? null, lessonId);
  if (!a.ok) return new Response(a.reason, { status: a.status });
  if (videoProvider() !== "aws" || !a.lesson.awsPrefix) return new Response("Not available", { status: 404 });
  if (s) {
    await db.playbackLog.create({
      data: { studentId: s.student.id, lessonId, sessionId: s.sessionId, ip: clientIp(req), userAgent: req.headers.get("user-agent")?.slice(0, 300) },
    });
  }
  try {
    return new Response(await signedPlaylist(a.lesson), {
      headers: { "Content-Type": "application/vnd.apple.mpegurl", "Cache-Control": "private, no-store" },
    });
  } catch (e) {
    console.error("[learn/hls]", e);
    return new Response("Video temporarily unavailable", { status: 502 });
  }
}

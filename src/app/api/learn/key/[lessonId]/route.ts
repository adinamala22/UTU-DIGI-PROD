import { currentStudent } from "@/lib/academy/auth";
import { lessonAccess } from "@/lib/academy/access";
import { openSecret } from "@/lib/academy/crypto";
import { rateLimit } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

/** AES-128 key for one lesson. Never cached, only for an enrolled + verified student on a live session. */
export async function GET(req: Request, { params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = await params;
  // Browsers send this for same-origin media requests; scripts on other sites can't read it anyway (no CORS).
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return new Response("Forbidden", { status: 403 });
  const s = await currentStudent();
  if (s && !rateLimit(`key:${s.student.id}`, 60, 10 * 60_000)) return new Response("Slow down", { status: 429 });
  const a = await lessonAccess(s?.student ?? null, lessonId);
  if (!a.ok) return new Response(a.reason, { status: a.status });
  if (!a.lesson.hlsKeyEnc) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(openSecret(a.lesson.hlsKeyEnc)), {
    headers: { "Content-Type": "application/octet-stream", "Cache-Control": "private, no-store, max-age=0" },
  });
}

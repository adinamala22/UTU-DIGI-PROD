import { PDFDocument, StandardFonts, rgb, degrees } from "pdf-lib";
import { currentStudent } from "@/lib/academy/auth";
import { db } from "@/lib/db";
import { readPrivate } from "@/lib/storage";
import { rateLimit } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

/** Course resource download. PDFs are stamped with the buyer's name/email/id on every page. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await currentStudent();
  if (!s) return new Response("Please log in", { status: 401 });
  if (!s.student.emailVerifiedAt) return new Response("Confirm your email first", { status: 403 });
  if (!rateLimit(`res:${s.student.id}`, 30, 60 * 60_000)) return new Response("Download limit reached. Try again in an hour.", { status: 429 });
  const res = await db.resource.findUnique({ where: { id } });
  if (!res) return new Response("Not found", { status: 404 });
  const enr = await db.enrollment.findUnique({ where: { studentId_courseId: { studentId: s.student.id, courseId: res.courseId } } });
  if (!enr || enr.revoked) return new Response("You are not enrolled in this course", { status: 403 });

  let body = await readPrivate(res.storageKey);
  if (!body) return new Response("File missing. Contact support.", { status: 404 });
  const stamp = `Licensed to ${s.student.name} <${s.student.email}> · ID ${s.student.id.slice(-8)} · Personal use only. Sharing or reselling is illegal.`;
  if (res.fileName.toLowerCase().endsWith(".pdf")) {
    try {
      const pdf = await PDFDocument.load(body, { ignoreEncryption: true });
      const font = await pdf.embedFont(StandardFonts.Helvetica);
      for (const page of pdf.getPages()) {
        const { width, height } = page.getSize();
        page.drawText(stamp, { x: 24, y: 14, size: 7, font, color: rgb(0.45, 0.45, 0.45) });
        page.drawText(s.student.email, {
          x: width * 0.2, y: height * 0.35, size: 28, font, color: rgb(0.5, 0.5, 0.5), opacity: 0.08, rotate: degrees(35),
        });
      }
      pdf.setAuthor(s.student.email);
      pdf.setSubject(stamp);
      body = Buffer.from(await pdf.save());
    } catch (e) {
      console.error("[resource] stamp failed", e);
      return new Response("Could not prepare this file. Contact support.", { status: 500 });
    }
  }
  await db.auditLog.create({ data: { actor: `student:${s.student.id}`, action: "resource.download", target: res.id } });
  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="${res.fileName.replace(/["\r\n]/g, "")}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

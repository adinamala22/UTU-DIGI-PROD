import "server-only";
import { secret } from "../secrets";
import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "../db";
import { randomToken, sha256 } from "./crypto";

export const STUDENT_COOKIE = "utu_student";
const SESSION_DAYS = 30;
export const MAX_DEVICES = 2;
const MAX_FAILED = 8;
const LOCK_MINUTES = 15;
let dummyHash: Promise<string> | undefined;

export const hashPassword = (pw: string) => bcrypt.hash(pw, 12);

/** Path inside the academy area. Works on the shop host (/academy/...) and on academy.* (rewritten). */
export const academyPath = (p = "") => `/academy${p}`;
export function academyUrl(p = "") {
  const base = secret("ACADEMY_URL").replace(/\/$/, "");
  if (base) return `${base}${academyPath(p)}`;
  return `${(process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "")}${academyPath(p)}`;
}

/** Only allow same-site relative redirects after login. */
export function safeNext(next?: string | null) {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return academyPath("/my-courses");
  return next;
}

async function requestInfo() {
  const h = await headers();
  return {
    ip: h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || null,
    userAgent: h.get("user-agent")?.slice(0, 300) || null,
  };
}

/** Creates a session and enforces the device limit (oldest sessions are signed out). */
export async function startSession(studentId: string) {
  const token = randomToken();
  const info = await requestInfo();
  await db.studentSession.create({ data: { studentId, tokenHash: sha256(token), ...info } });
  const active = await db.studentSession.findMany({
    where: { studentId, revokedAt: null },
    orderBy: { lastSeenAt: "desc" },
    select: { id: true },
  });
  const extra = active.slice(MAX_DEVICES).map((s) => s.id);
  if (extra.length) await db.studentSession.updateMany({ where: { id: { in: extra } }, data: { revokedAt: new Date() } });
  (await cookies()).set(STUDENT_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
}

export async function currentStudent() {
  const token = (await cookies()).get(STUDENT_COOKIE)?.value;
  if (!token) return null;
  const session = await db.studentSession.findUnique({ where: { tokenHash: sha256(token) }, include: { student: true } });
  if (!session || session.revokedAt || session.student.disabledAt) return null;
  if (Date.now() - session.lastSeenAt.getTime() > SESSION_DAYS * 86400_000) return null;
  if (Date.now() - session.lastSeenAt.getTime() > 5 * 60_000) {
    await db.studentSession.update({ where: { id: session.id }, data: { lastSeenAt: new Date() } });
  }
  return { student: session.student, sessionId: session.id };
}

export async function requireStudent(next?: string) {
  const s = await currentStudent();
  if (!s) redirect(`${academyPath("/login")}?next=${encodeURIComponent(next || academyPath("/my-courses"))}`);
  return s;
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(STUDENT_COOKIE)?.value;
  if (token) await db.studentSession.updateMany({ where: { tokenHash: sha256(token) }, data: { revokedAt: new Date() } });
  jar.delete(STUDENT_COOKIE);
}

/** Returns the student or an error message. Locks the account for a while after repeated failures. */
export async function checkLogin(email: string, password: string) {
  const student = await db.student.findUnique({ where: { email: email.trim().toLowerCase() } });
  const fail = "Wrong email or password.";
  if (!student) {
    dummyHash ??= bcrypt.hash("not-a-real-password", 12);
    await bcrypt.compare(password, await dummyHash); // same timing as a real check
    return { error: fail };
  }
  if (student.disabledAt) return { error: "This account is disabled. Contact support." };
  if (student.lockedUntil && student.lockedUntil > new Date()) {
    return { error: `Too many attempts. Try again after ${LOCK_MINUTES} minutes or reset your password.` };
  }
  const ok = await bcrypt.compare(password, student.passwordHash);
  if (!ok) {
    const failed = student.failedLogins + 1;
    await db.student.update({
      where: { id: student.id },
      data: failed >= MAX_FAILED ? { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) } : { failedLogins: failed },
    });
    return { error: fail };
  }
  if (student.failedLogins || student.lockedUntil) {
    await db.student.update({ where: { id: student.id }, data: { failedLogins: 0, lockedUntil: null } });
  }
  return { student };
}

/* ----------------------------- email tokens ----------------------------- */

export async function issueEmailToken(studentId: string, kind: "VERIFY" | "RESET") {
  const token = randomToken();
  await db.emailToken.create({
    data: { studentId, kind, tokenHash: sha256(token), expiresAt: new Date(Date.now() + (kind === "VERIFY" ? 48 * 3600_000 : 30 * 60_000)) },
  });
  return token;
}

export async function consumeEmailToken(token: string, kind: "VERIFY" | "RESET") {
  const row = await db.emailToken.findUnique({ where: { tokenHash: sha256(token) } });
  if (!row || row.kind !== kind || row.usedAt || row.expiresAt < new Date()) return null;
  const used = await db.emailToken.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } });
  return used.count ? row.studentId : null;
}

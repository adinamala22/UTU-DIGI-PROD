"use server";
import { z } from "zod";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/ratelimit";
import {
  academyPath, checkLogin, consumeEmailToken, currentStudent, endSession, hashPassword, issueEmailToken, safeNext, startSession,
} from "@/lib/academy/auth";
import { sendResetEmail, sendVerifyEmail } from "@/lib/academy/emails";

export type FormState = { error?: string; ok?: string; values?: Record<string, string> } | undefined;

async function ip() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "local";
}

const password = z.string().min(10, "Password must be at least 10 characters").max(128);
const COMMON = ["1234567890", "password12", "qwertyuiop", "0987654321", "1111111111", "password123", "iloveyou12"];

const signupSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email").max(120),
  phone: z.string().trim().regex(/^(\+?91)?[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number"),
  password,
  next: z.string().optional(),
});

export async function signup(_: FormState, fd: FormData): Promise<FormState> {
  if (!rateLimit(`signup:${await ip()}`, 5, 10 * 60_000)) return { error: "Too many sign-ups from this network. Try again later." };
  const values = { name: String(fd.get("name") ?? ""), email: String(fd.get("email") ?? ""), phone: String(fd.get("phone") ?? "") };
  const p = signupSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message, values };
  const d = p.data;
  if (COMMON.includes(d.password.toLowerCase())) return { error: "That password is too common. Pick another.", values };
  if (await db.student.findUnique({ where: { email: d.email } })) {
    return { error: "An account with this email already exists. Please log in.", values };
  }
  const student = await db.student.create({
    data: { name: d.name, email: d.email, phone: d.phone.replace(/^(\+?91)/, ""), passwordHash: await hashPassword(d.password) },
  });
  await sendVerifyEmail(student.email, student.name, await issueEmailToken(student.id, "VERIFY"));
  await startSession(student.id);
  redirect(safeNext(d.next));
}

export async function login(_: FormState, fd: FormData): Promise<FormState> {
  if (!rateLimit(`login:${await ip()}`, 10, 10 * 60_000)) return { error: "Too many attempts. Wait 10 minutes." };
  const email = String(fd.get("email") || "");
  const pw = String(fd.get("password") || "");
  const r = await checkLogin(email, pw);
  if ("error" in r) return { error: r.error, values: { email } };
  await startSession(r.student.id);
  redirect(safeNext(String(fd.get("next") || "")));
}

export async function logout() {
  await endSession();
  redirect(academyPath("/login"));
}

export async function forgotPassword(_: FormState, fd: FormData): Promise<FormState> {
  if (!rateLimit(`forgot:${await ip()}`, 5, 15 * 60_000)) return { error: "Too many requests. Try again later." };
  const email = String(fd.get("email") || "").trim().toLowerCase();
  const student = email ? await db.student.findUnique({ where: { email } }) : null;
  if (student && !student.disabledAt) await sendResetEmail(student.email, student.name, await issueEmailToken(student.id, "RESET"));
  return { ok: "If that email has an account, a reset link is on its way. Check spam too." };
}

export async function resetPassword(_: FormState, fd: FormData): Promise<FormState> {
  const pw = password.safeParse(fd.get("password"));
  if (!pw.success) return { error: pw.error.issues[0].message };
  const studentId = await consumeEmailToken(String(fd.get("t") || ""), "RESET");
  if (!studentId) return { error: "This link is invalid or expired. Ask for a new one." };
  await db.$transaction([
    db.student.update({
      where: { id: studentId },
      data: { passwordHash: await hashPassword(pw.data), failedLogins: 0, lockedUntil: null, emailVerifiedAt: new Date() },
    }),
    db.studentSession.updateMany({ where: { studentId, revokedAt: null }, data: { revokedAt: new Date() } }),
  ]);
  await startSession(studentId);
  redirect(academyPath("/my-courses"));
}

export async function resendVerification(): Promise<FormState> {
  const s = await currentStudent();
  if (!s) return { error: "Please log in." };
  if (s.student.emailVerifiedAt) return { ok: "Your email is already confirmed." };
  if (!rateLimit(`verify:${s.student.id}`, 3, 15 * 60_000)) return { error: "Please wait a few minutes before asking again." };
  await sendVerifyEmail(s.student.email, s.student.name, await issueEmailToken(s.student.id, "VERIFY"));
  return { ok: `Sent to ${s.student.email}. Check spam too.` };
}

export async function signOutOtherDevices() {
  const s = await currentStudent();
  if (!s) redirect(academyPath("/login"));
  await db.studentSession.updateMany({
    where: { studentId: s.student.id, revokedAt: null, id: { not: s.sessionId } },
    data: { revokedAt: new Date() },
  });
  redirect(academyPath("/account?done=1"));
}

export async function changePassword(_: FormState, fd: FormData): Promise<FormState> {
  const s = await currentStudent();
  if (!s) return { error: "Please log in." };
  const r = await checkLogin(s.student.email, String(fd.get("current") || ""));
  if ("error" in r) return { error: "Current password is wrong." };
  const pw = password.safeParse(fd.get("password"));
  if (!pw.success) return { error: pw.error.issues[0].message };
  await db.student.update({ where: { id: s.student.id }, data: { passwordHash: await hashPassword(pw.data) } });
  await db.studentSession.updateMany({
    where: { studentId: s.student.id, revokedAt: null, id: { not: s.sessionId } },
    data: { revokedAt: new Date() },
  });
  return { ok: "Password changed. Other devices were signed out." };
}

/** Called by /academy/verify with the token from the email. */
export async function verifyEmailToken(token: string) {
  const studentId = await consumeEmailToken(token, "VERIFY");
  if (!studentId) return false;
  await db.student.update({ where: { id: studentId }, data: { emailVerifiedAt: new Date() } });
  return true;
}

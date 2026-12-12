import "server-only";
import { db } from "../db";
import { currentStudent } from "./auth";

export const CATEGORIES = {
  DOUBT: { label: "Doubts", emoji: "❓", hint: "Stuck on a step? Ask here." },
  RESULT: { label: "Results", emoji: "🏆", hint: "Share your views, followers and wins." },
  GENERAL: { label: "General", emoji: "💬", hint: "Ideas, feedback, anything else." },
} as const;
export type Category = keyof typeof CATEGORIES;
export const isCategory = (c: unknown): c is Category => typeof c === "string" && c in CATEGORIES;

/** Community is for verified students with at least one active course. */
export async function communityMember() {
  const s = await currentStudent();
  if (!s) return { ok: false as const, reason: "login" as const };
  if (!s.student.emailVerifiedAt) return { ok: false as const, reason: "verify" as const, student: s.student };
  if (s.student.communityBannedAt) return { ok: false as const, reason: "banned" as const, student: s.student };
  const enrolled = await db.enrollment.count({ where: { studentId: s.student.id, revoked: false } });
  if (!enrolled) return { ok: false as const, reason: "enroll" as const, student: s.student };
  return { ok: true as const, student: s.student };
}

export const firstName = (name?: string | null) => (name ? name.trim().split(/\s+/)[0] : "Student");

export function timeAgo(d: Date) {
  const s = Math.floor((Date.now() - d.getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d ago`;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

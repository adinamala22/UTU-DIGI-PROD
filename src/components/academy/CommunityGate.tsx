import Link from "next/link";
import { Users } from "lucide-react";
import { ResendVerify } from "./ResendVerify";

export function CommunityGate({ reason, email, next }: { reason: "login" | "verify" | "enroll" | "banned"; email?: string; next: string }) {
  return (
    <section className="mx-auto max-w-lg px-4 py-16 text-center">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-brand"><Users className="h-8 w-8 text-white" /></div>
      <h1 className="mt-6 font-display text-3xl font-black text-white">Student community</h1>
      {reason === "login" && (<><p className="mt-3 text-muted">Log in to ask doubts and share your results with other students.</p><Link href={`/academy/login?next=${encodeURIComponent(next)}`} className="btn-primary mt-6">Log in</Link></>)}
      {reason === "verify" && email && <div className="mt-6 text-left"><ResendVerify email={email} /></div>}
      {reason === "enroll" && (<><p className="mt-3 text-muted">The community is for students of the course. Join the course to get in.</p><Link href="/academy" className="btn-cta mt-6">See the course</Link></>)}
      {reason === "banned" && <p className="mt-3 text-muted">Your community access is paused. Contact support if you think this is a mistake.</p>}
    </section>
  );
}

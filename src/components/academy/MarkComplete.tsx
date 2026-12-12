"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, ChevronRight } from "lucide-react";

/**
 * One button to finish a lesson.
 *  - With a next lesson: "Complete & continue" marks it done and opens the next one (already done: plain "Next lesson").
 *  - Last lesson: "Mark as complete" / "Completed".
 * Watching 90% of the video also marks it done automatically (see /api/learn/beat).
 */
export function MarkComplete({ lessonId, done, nextHref }: { lessonId: string; done: boolean; nextHref?: string | null }) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  if (done && nextHref) {
    return <Link href={nextHref} className="btn-primary">Next lesson <ChevronRight className="h-4 w-4" /></Link>;
  }
  if (done) return <span className="flex items-center gap-2 text-sm text-success"><CheckCircle2 className="h-4 w-4" /> Completed</span>;

  return (
    <button
      disabled={busy}
      className={nextHref ? "btn-primary" : "btn-secondary !py-2"}
      onClick={async () => {
        setBusy(true);
        const res = await fetch("/api/learn/beat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lessonId, complete: true }) }).catch(() => null);
        if (res?.ok && nextHref) {
          router.push(nextHref);
          return;
        }
        setBusy(false);
        router.refresh();
      }}
    >
      {nextHref ? <>{busy ? "Saving…" : "Complete & continue"} <ChevronRight className="h-4 w-4" /></> : busy ? "Saving…" : "Mark as complete"}
    </button>
  );
}

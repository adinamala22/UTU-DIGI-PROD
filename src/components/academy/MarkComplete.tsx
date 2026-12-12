"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";

export function MarkComplete({ lessonId, done }: { lessonId: string; done: boolean }) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  if (done) return <span className="flex items-center gap-2 text-sm text-success"><CheckCircle2 className="h-4 w-4" /> Completed</span>;
  return (
    <button
      disabled={busy}
      className="btn-secondary !py-2"
      onClick={async () => {
        setBusy(true);
        await fetch("/api/learn/beat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lessonId, complete: true }) });
        router.refresh();
      }}
    >
      Mark as complete
    </button>
  );
}

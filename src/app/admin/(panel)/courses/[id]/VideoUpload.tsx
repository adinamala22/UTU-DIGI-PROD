"use client";
import { useRef, useState } from "react";
import { UploadCloud } from "lucide-react";
import { finishBunnyUpload, startBunnyUpload } from "../../../academy-actions";

const CHUNK = 32 * 1024 * 1024;
const b64 = (s: string) => btoa(unescape(encodeURIComponent(s)));

/** Uploads a lesson video straight from the browser to Bunny Stream (TUS, resumable chunks). */
export function VideoUpload({ lessonId, hasVideo }: { lessonId: string; hasVideo: boolean }) {
  const [pct, setPct] = useState<number | null>(null);
  const [msg, setMsg] = useState("");
  const input = useRef<HTMLInputElement>(null);

  async function upload(file: File) {
    setMsg("");
    setPct(0);
    try {
      const duration = await new Promise<number | undefined>((res) => {
        const v = document.createElement("video");
        v.preload = "metadata";
        v.onloadedmetadata = () => res(v.duration);
        v.onerror = () => res(undefined);
        v.src = URL.createObjectURL(file);
      });
      const s = await startBunnyUpload(lessonId);
      if ("error" in s) throw new Error(s.error);
      const auth = {
        AuthorizationSignature: s.signature, AuthorizationExpire: String(s.expire), VideoId: s.videoId, LibraryId: s.libraryId, "Tus-Resumable": "1.0.0",
      };
      const create = await fetch("https://video.bunnycdn.com/tusupload", {
        method: "POST",
        headers: { ...auth, "Upload-Length": String(file.size), "Upload-Metadata": `filetype ${b64(file.type || "video/mp4")},title ${b64(file.name)}` },
      });
      const loc = create.headers.get("Location");
      if (!create.ok || !loc) throw new Error(`Upload could not start (${create.status})`);
      const url = new URL(loc, "https://video.bunnycdn.com/").toString();
      let offset = 0;
      while (offset < file.size) {
        const chunk = file.slice(offset, offset + CHUNK);
        let tries = 0;
        for (;;) {
          const r = await fetch(url, {
            method: "PATCH",
            headers: { ...auth, "Content-Type": "application/offset+octet-stream", "Upload-Offset": String(offset) },
            body: chunk,
          }).catch(() => null);
          if (r?.ok) { offset = Number(r.headers.get("Upload-Offset") ?? offset + chunk.size); break; }
          if (++tries > 4) throw new Error("Network kept failing, try again (it resumes from the start of this file)");
          await new Promise((w) => setTimeout(w, 1500 * tries));
        }
        setPct(Math.round((offset / file.size) * 100));
      }
      await finishBunnyUpload(lessonId, s.videoId, duration);
      setMsg("✅ Uploaded. Bunny is encoding it (a few minutes), then students can watch.");
    } catch (e) {
      setMsg(`❌ ${(e as Error).message}`);
    } finally {
      setPct(null);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <label className={`btn-secondary cursor-pointer !py-1.5 ${pct !== null ? "pointer-events-none opacity-60" : ""}`}>
        <UploadCloud className="h-4 w-4" /> {hasVideo ? "Replace video" : "Upload video"}
        <input ref={input} type="file" accept="video/*" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
      </label>
      {pct !== null && (
        <div className="flex items-center gap-2 text-xs text-muted">
          <div className="h-2 w-40 overflow-hidden rounded bg-white/10"><div className="h-full bg-brand transition-all" style={{ width: `${pct}%` }} /></div>
          {pct}% · keep this tab open
        </div>
      )}
      {msg && <span className="text-xs">{msg}</span>}
    </div>
  );
}

"use client";
import { startTransition, useActionState, useRef, useState } from "react";
import { ImagePlus, Send, X } from "lucide-react";
import { addComment, createPost, type CState } from "@/app/academy/community/actions";

const CATS = [
  { id: "DOUBT", label: "❓ Doubt" },
  { id: "RESULT", label: "🏆 Result" },
  { id: "GENERAL", label: "💬 General" },
];

/** Screenshots are shrunk in the browser (max 1600 px JPEG) so 3 of them fit the 4 MB upload limit. */
async function shrink(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.82));
    return blob && blob.size < file.size ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

function Msg({ s }: { s: CState }) {
  if (!s?.error) return null;
  return <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{s.error}</p>;
}

export function NewPostForm({ defaultCategory = "DOUBT", startOpen = false, bodyPrefill }: { defaultCategory?: string; startOpen?: boolean; bodyPrefill?: string }) {
  const [state, action, pending] = useActionState(createPost, undefined);
  const [open, setOpen] = useState(startOpen);
  const [cat, setCat] = useState(state?.values?.category || defaultCategory);
  const [previews, setPreviews] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const submit = async (fd: FormData) => {
    const files = fd.getAll("images").filter((f): f is File => f instanceof File && f.size > 0).slice(0, 3);
    fd.delete("images");
    for (const f of files) fd.append("images", await shrink(f));
    startTransition(() => action(fd));
  };
  if (!open && !state?.error) {
    return (
      <button onClick={() => setOpen(true)} className="card flex w-full items-center gap-3 p-4 text-left text-muted transition hover:border-white/20">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand text-white">+</span>
        Ask a doubt or share your result…
      </button>
    );
  }
  return (
    <form action={submit} className="card space-y-4 p-5">
      <div className="flex flex-wrap gap-2">
        {CATS.map((c) => (
          <button key={c.id} type="button" onClick={() => setCat(c.id)} className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${cat === c.id ? "bg-brand text-white" : "bg-white/5 text-muted hover:text-white"}`}>
            {c.label}
          </button>
        ))}
        <input type="hidden" name="category" value={cat} />
      </div>
      <input name="title" defaultValue={state?.values?.title} placeholder={cat === "RESULT" ? "e.g. My first reel crossed 100K views!" : cat === "DOUBT" ? "e.g. Render fails at the audit step" : "Title"} className="input !py-3 !text-base" required maxLength={140} aria-label="Title" />
      <textarea name="body" defaultValue={state?.values?.body ?? bodyPrefill} rows={bodyPrefill ? 7 : 5} placeholder={cat === "DOUBT" ? "What did you try? Which lesson? Paste the error (hide any keys)." : "Tell everyone the details…"} className="input" required maxLength={5000} aria-label="Details" />
      {previews.length > 0 && (
        <div className="flex gap-2">
          {previews.map((src) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={src} src={src} alt="" className="h-20 w-20 rounded-lg object-cover" />
          ))}
        </div>
      )}
      <Msg s={state} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="btn-secondary cursor-pointer !py-2">
          <ImagePlus className="h-4 w-4" /> Screenshots (max 3)
          <input
            ref={fileRef} type="file" name="images" accept="image/*" multiple className="hidden"
            onChange={(e) => setPreviews(Array.from(e.target.files ?? []).slice(0, 3).map((f) => URL.createObjectURL(f)))}
          />
        </label>
        <div className="flex gap-2">
          <button type="button" onClick={() => { setOpen(false); setPreviews([]); }} className="btn-ghost !py-2"><X className="h-4 w-4" /> Cancel</button>
          <button disabled={pending} className="btn-primary !py-2">{pending ? "Posting…" : <>Post <Send className="h-4 w-4" /></>}</button>
        </div>
      </div>
      <p className="text-xs text-muted">Only enrolled students see the community. Never post API keys, passwords or course videos.</p>
    </form>
  );
}

export function CommentForm({ postId }: { postId: string }) {
  const [state, action, pending] = useActionState(addComment, undefined);
  return (
    <form action={action} key={state?.ok ? Math.random() : "form"} className="space-y-2">
      <input type="hidden" name="postId" value={postId} />
      <textarea name="body" defaultValue={state?.values?.body} rows={3} placeholder="Write a helpful reply…" className="input" required maxLength={3000} aria-label="Reply" />
      <Msg s={state} />
      <div className="flex justify-end"><button disabled={pending} className="btn-primary !py-2">{pending ? "Sending…" : "Reply"}</button></div>
    </form>
  );
}

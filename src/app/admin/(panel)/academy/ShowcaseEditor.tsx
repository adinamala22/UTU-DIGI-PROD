"use client";
import { useActionState } from "react";
import { saveBrand, saveFounder, saveHeroExtras, saveShowcase, uploadFounderPhoto, type ShowcaseState } from "../../academy-actions";

function Msg({ s }: { s: ShowcaseState }) {
  if (!s) return null;
  return <p className={`text-sm ${s.error ? "text-red-300" : "text-emerald-300"}`}>{s.error ?? s.ok}</p>;
}

export function PhotoForm({ photoUrl, name }: { photoUrl: string; name: string }) {
  const [state, action, pending] = useActionState(uploadFounderPhoto, undefined);
  return (
    <form action={action} className="flex flex-wrap items-center gap-4">
      <div className="h-24 w-20 overflow-hidden rounded-xl bg-white/5">
        {photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photoUrl} alt={name} className="h-full w-full object-cover" />
        ) : <div className="flex h-full items-center justify-center text-xs text-muted">No photo</div>}
      </div>
      <input type="file" name="photo" accept="image/*" className="input max-w-xs" required />
      <button disabled={pending} className="btn-primary">{pending ? "Uploading…" : "Upload photo"}</button>
      <Msg s={state} />
    </form>
  );
}

export function JsonForm({ json }: { json: string }) {
  const [state, action, pending] = useActionState(saveShowcase, undefined);
  return (
    <form action={action} className="space-y-3">
      <textarea name="json" defaultValue={json} rows={32} spellCheck={false} className="input font-mono !text-xs leading-relaxed" />
      <div className="flex items-center gap-4">
        <button disabled={pending} className="btn-primary">{pending ? "Saving…" : "Save page content"}</button>
        <Msg s={state} />
      </div>
    </form>
  );
}

type Founder = { name: string; role: string; bio: string; highlights: string[]; links: { label: string; url: string }[] };

export function FounderForm({ founder }: { founder: Founder }) {
  const [state, action, pending] = useActionState(saveFounder, undefined);
  const link = (label: string) => founder.links.find((l) => l.label === label)?.url ?? "";
  const field = (name: string, label: string, value: string, placeholder = "") => (
    <label className="block"><span className="label">{label}</span><input name={name} defaultValue={value} placeholder={placeholder} className="input" /></label>
  );
  return (
    <form action={action} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {field("name", "Name", founder.name)}
        {field("role", "Title / role", founder.role, "Founder, Dwarak Diaries · Full-stack developer")}
      </div>
      <label className="block"><span className="label">Bio</span><textarea name="bio" defaultValue={founder.bio} rows={5} className="input" /></label>
      <label className="block"><span className="label">Highlights (one per line, max 8)</span><textarea name="highlights" defaultValue={founder.highlights.join("\n")} rows={4} className="input" /></label>
      <div className="grid gap-4 sm:grid-cols-2">
        {field("linkedin", "LinkedIn URL", link("LinkedIn"), "https://www.linkedin.com/in/your-name")}
        {field("github", "GitHub URL", link("GitHub"), "https://github.com/your-name")}
        {field("instagram", "Instagram URL", link("Instagram"), "https://www.instagram.com/dwarakdiaries/")}
        {field("youtube", "YouTube URL", link("YouTube"), "https://www.youtube.com/@DwarakDiaries")}
        {field("website", "Website (optional)", link("Website"), "https://urltuneup.com")}
      </div>
      <p className="text-xs text-muted">Leave a link empty to hide its icon. Changes show on the academy page right away.</p>
      <div className="flex items-center gap-4">
        <button disabled={pending} className="btn-primary">{pending ? "Saving…" : "Save founder profile"}</button>
        <Msg s={state} />
      </div>
    </form>
  );
}

export function BrandForm({ brand }: { brand: { name: string; tagline: string; logoUrl: string } }) {
  const [state, action, pending] = useActionState(saveBrand, undefined);
  return (
    <form action={action} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block"><span className="label">Academy name</span><input name="name" defaultValue={brand.name} className="input" maxLength={40} required /></label>
        <label className="block"><span className="label">Tagline (small, under the name)</span><input name="tagline" defaultValue={brand.tagline} className="input" maxLength={60} /></label>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        {brand.logoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={brand.logoUrl} alt="" className="h-10 w-auto rounded" />
        )}
        <label className="block"><span className="label">Logo (optional, PNG/SVG, under 2 MB)</span><input type="file" name="logo" accept="image/*" className="text-sm text-muted" /></label>
        {brand.logoUrl && <label className="flex items-center gap-2 text-sm text-muted"><input type="checkbox" name="removeLogo" /> Remove logo</label>}
      </div>
      <div className="flex items-center gap-4">
        <button disabled={pending} className="btn-primary">{pending ? "Saving…" : "Save name & logo"}</button>
        <Msg s={state} />
      </div>
    </form>
  );
}

export function HeroExtrasForm({ trailerId, steps }: { trailerId: string; steps: string[] }) {
  const [state, action, pending] = useActionState(saveHeroExtras, undefined);
  return (
    <form action={action} className="space-y-3">
      <label className="block">
        <span className="label">Course trailer (YouTube link, optional)</span>
        <input name="trailer" defaultValue={trailerId ? `https://youtu.be/${trailerId}` : ""} className="input" placeholder="https://youtu.be/… (unlisted is fine)" maxLength={200} />
        <span className="mt-1 block text-xs text-muted">Shown in the top section as a thumbnail with a play button. It loads only when tapped. Leave empty to hide.</span>
      </label>
      <label className="block">
        <span className="label">&ldquo;The system&rdquo; steps (one per line, up to 10)</span>
        <textarea name="steps" defaultValue={steps.join("\n")} rows={7} className="input font-mono text-sm" />
        <span className="mt-1 block text-xs text-muted">Shown as a row of chips above &ldquo;What you&apos;ll make&rdquo;. The last step is highlighted (e.g. Views). Empty = hidden.</span>
      </label>
      <div className="flex items-center gap-4">
        <button disabled={pending} className="btn-primary">{pending ? "Saving…" : "Save trailer & steps"}</button>
        <Msg s={state} />
      </div>
    </form>
  );
}

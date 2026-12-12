import { loadSecrets } from "@/lib/secrets";
import { PageHeader, Panel } from "@/components/admin/ui";
import { getShowcase } from "@/lib/academy/showcase";
import { followerHistory, liveConfigured } from "@/lib/academy/live";
import { getLandingShowcase } from "@/lib/academy/landing";
import { refreshLive, removeFounderPhoto, resetShowcase } from "../../academy-actions";
import { BrandForm, FounderForm, HeroExtrasForm, JsonForm, PhotoForm } from "./ShowcaseEditor";

export const dynamic = "force-dynamic";

export default async function AcademyPageEditor() {
  await loadSecrets();
  const [show, landing, history] = await Promise.all([getShowcase(), getLandingShowcase(), followerHistory()]);
  const cfg = liveConfigured();
  const dot = (ok: boolean) => <span className={`mr-2 inline-block h-2 w-2 rounded-full ${ok ? "bg-emerald-400" : "bg-white/20"}`} />;
  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title="Academy page" description="Founder profile, live stats, reel examples and follower growth on academy.urltuneup.com." />

      <Panel title="Academy name & logo">
        <BrandForm brand={show.brand} />
      </Panel>

      <Panel title="Trailer & system steps">
        <HeroExtrasForm trailerId={show.hero.trailerId} steps={show.steps} />
      </Panel>

      <Panel title="Founder photo">
        <PhotoForm photoUrl={show.founder.photoUrl} name={show.founder.name} />
        <p className="mt-3 text-xs text-muted">Portrait (4:5), at least 800 px wide, under 4 MB. Until you upload one, the page shows your initials.</p>
        {show.founder.photoUrl && <form action={removeFounderPhoto} className="mt-2"><button className="text-xs text-red-300 underline">Remove photo (back to initials)</button></form>}
      </Panel>

      <Panel title="Founder profile">
        <FounderForm founder={show.founder} />
      </Panel>

      <Panel title="Live stats" actions={<form action={refreshLive}><button className="btn-secondary !py-1.5">Refresh now</button></form>}>
        <ul className="space-y-1 text-sm">
          <li className="text-white">{dot(cfg.youtube)}YouTube Data API {cfg.youtube ? "connected" : "not set (YOUTUBE_API_KEY)"}</li>
          <li className="text-white">{dot(cfg.instagram)}Instagram Graph API {cfg.instagram ? "connected" : "not set (IG_GRAPH_TOKEN + IG_ACCOUNTS)"}</li>
        </ul>
        <p className="mt-3 text-sm text-muted">
          {landing.fetchedAt
            ? `Live numbers in use: ${landing.liveKeys.length} of ${show.stats.length} stats · fetched ${new Date(landing.fetchedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}. Refreshes every hour.`
            : "No live numbers yet: the page shows the numbers below (test data) with “as of” wording. Add the API keys before launch (docs/ACADEMY_SETUP.md)."}
        </p>
        {history.length > 0 && <p className="mt-1 text-xs text-muted">Growth chart: {history.length} daily snapshots saved automatically.</p>}
      </Panel>

      <Panel title="All page content (advanced, JSON)">
        <div className="mb-4 space-y-1 text-sm text-muted">
          <p><b className="text-white">stats[].source</b>: <code>static</code>, <code>ig_followers</code> (ref = username), <code>ig_reel_views</code> (ref = reel code), <code>yt_subscribers</code>, <code>yt_views</code>, <code>yt_videos</code>. Live values replace <code>value</code> when the API key is set.</p>
          <p><b className="text-white">styles[].examples</b>: <code>instagram</code> id = the code in instagram.com/reel/<b>CODE</b>; <code>youtube</code> id = the 11-character video ID.</p>
          <p><b className="text-white">showTestimonials</b>: turn on only when you have real student reviews in Admin → Testimonials.</p>
        </div>
        <JsonForm json={JSON.stringify(show, null, 2)} />
        <form action={resetShowcase} className="mt-4"><button className="text-xs text-muted underline">Reset everything to the defaults</button></form>
      </Panel>
    </div>
  );
}

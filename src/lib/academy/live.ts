import "server-only";
import { secret } from "@/lib/secrets";
import { unstable_cache, revalidateTag } from "next/cache";
import { db } from "../db";
import type { Showcase } from "./showcase";

/**
 * Live channel numbers from the OFFICIAL APIs only (no scraping):
 *  - YouTube Data API v3   YOUTUBE_API_KEY (+ YOUTUBE_CHANNEL_HANDLE, default @DwarakDiaries)
 *  - Instagram Graph API   IG_GRAPH_TOKEN + IG_ACCOUNTS="dwarakdiaries:<ig-user-id>,dwarak.explains:<ig-user-id>"
 * Cached for an hour. Anything not configured or failing falls back to the admin numbers.
 */
export type LiveStats = {
  fetchedAt: string;
  igFollowers: Record<string, number>;
  igReelViews: Record<string, number>;
  yt: { subscribers?: number; views?: number; videos?: number };
  ytVideoViews: Record<string, number>;
  errors: string[];
};

const HISTORY_KEY = "academy.followers.history";
const TAG = "academy-live";
const GRAPH = () => `https://graph.facebook.com/${process.env.IG_GRAPH_VERSION || "v21.0"}`;

async function getJson(url: string) {
  const r = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 160)}`);
  return r.json();
}

export function liveConfigured() {
  return { youtube: !!secret("YOUTUBE_API_KEY"), instagram: !!(secret("IG_GRAPH_TOKEN") && secret("IG_ACCOUNTS")) };
}

function igAccounts() {
  return (secret("IG_ACCOUNTS") || "")
    .split(",").map((p) => p.trim().split(":")).filter((p) => p.length === 2 && p[0] && /^\d+$/.test(p[1]))
    .map(([username, id]) => ({ username: username.replace(/^@/, "").toLowerCase(), id }));
}

async function fetchLive(ytVideoIds: string[], reelCodes: string[]): Promise<LiveStats> {
  const out: LiveStats = { fetchedAt: new Date().toISOString(), igFollowers: {}, igReelViews: {}, yt: {}, ytVideoViews: {}, errors: [] };

  const ytKey = secret("YOUTUBE_API_KEY");
  if (ytKey) {
    try {
      const handle = encodeURIComponent(secret("YOUTUBE_CHANNEL_HANDLE") || "@DwarakDiaries");
      const ch = await getJson(`https://www.googleapis.com/youtube/v3/channels?part=statistics&forHandle=${handle}&key=${ytKey}`);
      const st = ch.items?.[0]?.statistics;
      if (st) out.yt = { subscribers: Number(st.subscriberCount), views: Number(st.viewCount), videos: Number(st.videoCount) };
      if (ytVideoIds.length) {
        const v = await getJson(`https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${ytVideoIds.slice(0, 50).join(",")}&key=${ytKey}`);
        for (const it of v.items ?? []) out.ytVideoViews[it.id] = Number(it.statistics?.viewCount ?? 0);
      }
    } catch (e) {
      out.errors.push(`youtube: ${(e as Error).message}`);
    }
  }

  const token = secret("IG_GRAPH_TOKEN");
  if (token) {
    for (const acc of igAccounts()) {
      try {
        const u = await getJson(`${GRAPH()}/${acc.id}?fields=followers_count&access_token=${token}`);
        if (typeof u.followers_count === "number") out.igFollowers[acc.username] = u.followers_count;
        if (reelCodes.length) {
          const media = await getJson(`${GRAPH()}/${acc.id}/media?fields=id,shortcode&limit=100&access_token=${token}`);
          for (const m of (media.data ?? []) as { id: string; shortcode?: string }[]) {
            if (!m.shortcode || !reelCodes.includes(m.shortcode)) continue;
            try {
              const ins = await getJson(`${GRAPH()}/${m.id}/insights?metric=views&access_token=${token}`);
              const val = ins.data?.[0]?.values?.[0]?.value ?? ins.data?.[0]?.total_value?.value;
              if (typeof val === "number") out.igReelViews[m.shortcode] = val;
            } catch (e) {
              out.errors.push(`instagram ${m.shortcode}: ${(e as Error).message}`);
            }
          }
        }
      } catch (e) {
        out.errors.push(`instagram @${acc.username}: ${(e as Error).message}`);
      }
    }
  }

  // one follower snapshot per day for the growth chart
  const main = out.igFollowers[igAccounts()[0]?.username ?? ""];
  if (main) {
    const day = out.fetchedAt.slice(0, 10);
    const row = await db.setting.findUnique({ where: { key: HISTORY_KEY } });
    const hist = (Array.isArray(row?.value) ? row.value : []) as { date: string; followers: number }[];
    const next = [...hist.filter((h) => h.date !== day), { date: day, followers: main }].sort((a, b) => a.date.localeCompare(b.date)).slice(-365);
    await db.setting.upsert({ where: { key: HISTORY_KEY }, create: { key: HISTORY_KEY, value: next }, update: { value: next } });
  }
  if (out.errors.length) console.error("[academy live]", out.errors.join(" | "));
  return out;
}

export function getLiveStats(ytVideoIds: string[], reelCodes: string[]) {
  const { youtube, instagram } = liveConfigured();
  if (!youtube && !instagram) return Promise.resolve(null);
  return unstable_cache(() => fetchLive(ytVideoIds, reelCodes), [TAG, ytVideoIds.join(","), reelCodes.join(",")], {
    revalidate: 3600, tags: [TAG],
  })();
}

export const refreshLiveStats = () => revalidateTag(TAG);

export async function followerHistory() {
  const row = await db.setting.findUnique({ where: { key: HISTORY_KEY } }).catch(() => null);
  return (Array.isArray(row?.value) ? row.value : []) as { date: string; followers: number }[];
}

/* ------------------------------- merge into page ------------------------------- */

export function compact(n: number) {
  if (n >= 1e6) return { value: n / 1e6, suffix: "M", decimals: n >= 1e7 ? 1 : 2 };
  if (n >= 1e3) return { value: n / 1e3, suffix: "K", decimals: n >= 1e5 ? 0 : n >= 1e4 ? 1 : 2 };
  return { value: n, suffix: "", decimals: 0 };
}
const fmtViews = (n: number) => {
  const c = compact(n);
  return `${Number(c.value.toFixed(c.decimals))}${c.suffix} views`;
};
const label = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** Returns the showcase with live numbers swapped in, plus which stats are live. */
export function applyLive(show: Showcase, live: LiveStats | null, history: { date: string; followers: number }[]) {
  const liveKeys = new Set<number>();
  const stats = show.stats.map((s, i) => {
    let n: number | undefined;
    if (live) {
      if (s.source === "ig_followers") n = live.igFollowers[s.ref.replace(/^@/, "").toLowerCase()];
      if (s.source === "ig_reel_views") n = live.igReelViews[s.ref];
      if (s.source === "yt_subscribers") n = live.yt.subscribers;
      if (s.source === "yt_views") n = live.yt.views;
      if (s.source === "yt_videos") n = live.yt.videos;
    }
    if (n == null || !Number.isFinite(n)) return s;
    liveKeys.add(i);
    return { ...s, ...compact(n) };
  });
  const styles = show.styles.map((st) => ({
    ...st,
    examples: st.examples.map((ex) => {
      const v = ex.platform === "youtube" ? live?.ytVideoViews[ex.id] : live?.igReelViews[ex.id];
      return v != null ? { ...ex, stat: fmtViews(v) } : ex;
    }),
  }));
  const known = new Set(show.growth.points.map((p) => p.date));
  const points = [...show.growth.points, ...history.map((h) => ({ date: label(h.date), followers: h.followers })).filter((p) => !known.has(p.date))];
  return { show: { ...show, stats, styles, growth: { ...show.growth, points } }, liveKeys: [...liveKeys], fetchedAt: liveKeys.size ? live!.fetchedAt : null };
}

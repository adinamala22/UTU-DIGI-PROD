import "server-only";
import { getShowcase } from "./showcase";
import { loadSecrets } from "../secrets";
import { applyLive, followerHistory, getLiveStats } from "./live";

/** Showcase for the landing page with live API numbers merged in (falls back to admin numbers). */
export async function getLandingShowcase() {
  const [show] = await Promise.all([getShowcase(), loadSecrets()]);
  const ytIds = show.styles.flatMap((s) => s.examples).filter((e) => e.platform === "youtube").map((e) => e.id);
  const reelCodes = [
    ...show.styles.flatMap((s) => s.examples).filter((e) => e.platform === "instagram").map((e) => e.id),
    ...show.stats.filter((s) => s.source === "ig_reel_views").map((s) => s.ref),
  ];
  const [live, history] = await Promise.all([getLiveStats(ytIds, [...new Set(reelCodes)]).catch(() => null), followerHistory()]);
  return applyLive(show, live, history);
}

/** YouTube video id from a full link (watch, youtu.be, shorts, embed, live) or a bare id. "" = empty input, null = not YouTube. */
export function youtubeId(raw: string): string | null {
  const v = raw.trim();
  if (!v) return "";
  if (/^[A-Za-z0-9_-]{6,20}$/.test(v)) return v;
  let u: URL;
  try { u = new URL(v); } catch { return null; }
  const host = u.hostname.replace(/^(www\.|m\.)/, "");
  if (!["youtube.com", "youtu.be", "youtube-nocookie.com"].includes(host)) return null;
  const id = host === "youtu.be"
    ? u.pathname.split("/")[1]
    : u.searchParams.get("v") ?? u.pathname.match(/^\/(?:shorts|embed|live)\/([^/?#]+)/)?.[1];
  return id && /^[A-Za-z0-9_-]{6,20}$/.test(id) ? id : null;
}

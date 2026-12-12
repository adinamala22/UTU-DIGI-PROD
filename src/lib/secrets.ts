import "server-only";
import { db } from "./db";
import { openSecret, sealSecret } from "./academy/crypto";

/**
 * Keys the owner can set from Admin → Integrations (no redeploy needed).
 * Stored in the Setting table, each secret value sealed with AES-256-GCM (key derived from AUTH_SECRET).
 * Lookup order: admin value → environment variable → "".
 */
export type SecretField = { name: string; label: string; secret: boolean; help?: string; placeholder?: string };
export type SecretGroup = { id: string; title: string; intro: string; fields: SecretField[] };

export const SECRET_GROUPS: SecretGroup[] = [
  {
    id: "site", title: "Academy web address",
    intro: "Used in emails and links. Leave empty to use the store address + /academy (works with no DNS). After you add the academy.urltuneup.com DNS record, set it here.",
    fields: [{ name: "ACADEMY_URL", label: "Academy address", secret: false, placeholder: "https://academy.urltuneup.com" }],
  },
  {
    id: "razorpay", title: "Razorpay (UPI, cards, netbanking)",
    intro: "dashboard.razorpay.com → Account & Settings → API Keys. Use Test keys first, then Live keys at launch.",
    fields: [
      { name: "RAZORPAY_KEY_ID", label: "Key ID", secret: false, placeholder: "rzp_live_…" },
      { name: "RAZORPAY_KEY_SECRET", label: "Key secret", secret: true },
      { name: "RAZORPAY_WEBHOOK_SECRET", label: "Webhook secret", secret: true, help: "Razorpay → Webhooks → Add: the URL below, events payment.captured + order.paid, any secret you choose (paste it here too)." },
    ],
  },
  {
    id: "youpi", title: "YouPI UPI gateway (optional, self-hosted)",
    intro: "Only if you run your own YouPI server. Leave empty to use Razorpay only.",
    fields: [
      { name: "YOUPI_API_URL", label: "API URL", secret: false, placeholder: "https://pay.example.com" },
      { name: "YOUPI_MERCHANT_ID", label: "Merchant ID", secret: false },
      { name: "YOUPI_WEBHOOK_SECRET", label: "Webhook secret", secret: true },
    ],
  },
  {
    id: "email", title: "Email (Resend)",
    intro: "resend.com → API Keys. Verify your domain in Resend first so mails don't land in spam.",
    fields: [
      { name: "RESEND_API_KEY", label: "API key", secret: true, placeholder: "re_…" },
      { name: "EMAIL_FROM", label: "From address", secret: false, placeholder: "DDA Studio <hello@urltuneup.com>" },
    ],
  },
  {
    id: "video", title: "Course videos",
    intro: "Bunny Stream = upload videos straight from the course editor (recommended for plug-and-play). AWS = encrypted HLS uploaded with the local script.",
    fields: [
      { name: "VIDEO_PROVIDER", label: "Provider: bunny or aws", secret: false, placeholder: "bunny" },
      { name: "BUNNY_LIBRARY_ID", label: "Bunny library ID", secret: false, help: "bunny.net → Stream → your library → API." },
      { name: "BUNNY_API_KEY", label: "Bunny library API key", secret: true },
      { name: "BUNNY_TOKEN_KEY", label: "Bunny token authentication key", secret: true, help: "Library → Security → turn on Token authentication, copy the key." },
      { name: "COURSE_S3_REGION", label: "AWS region", secret: false, placeholder: "ap-south-1" },
      { name: "COURSE_S3_BUCKET", label: "AWS private bucket", secret: false },
      { name: "COURSE_S3_ACCESS_KEY_ID", label: "AWS access key ID", secret: false },
      { name: "COURSE_S3_SECRET_ACCESS_KEY", label: "AWS secret access key", secret: true },
      { name: "CLOUDFRONT_DOMAIN", label: "CloudFront domain (optional)", secret: false },
      { name: "CLOUDFRONT_KEY_PAIR_ID", label: "CloudFront key pair ID (optional)", secret: false },
      { name: "CLOUDFRONT_PRIVATE_KEY", label: "CloudFront private key PEM (optional)", secret: true },
    ],
  },
  {
    id: "live", title: "Live stats on the academy page",
    intro: "Optional. Without these the page shows the numbers from Admin → Academy page.",
    fields: [
      { name: "YOUTUBE_API_KEY", label: "YouTube Data API key", secret: true },
      { name: "YOUTUBE_CHANNEL_HANDLE", label: "YouTube handle", secret: false, placeholder: "@DwarakDiaries" },
      { name: "IG_GRAPH_TOKEN", label: "Instagram Graph API token", secret: true },
      { name: "IG_ACCOUNTS", label: "Instagram accounts", secret: false, placeholder: "dwarakdiaries:1784…,dwarak.explains:1784…" },
    ],
  },
];

const FIELDS = new Map(SECRET_GROUPS.flatMap((g) => g.fields).map((f) => [f.name, f]));
const KEY = "integrations";
const TTL_MS = 30_000;
let cache: Record<string, string> = {};
let loadedAt = 0;

/** Refresh the in-memory copy (at most every 30 s per server instance). Call at the top of entry points. */
export async function loadSecrets(force = false) {
  if (!force && Date.now() - loadedAt < TTL_MS) return;
  try {
    const row = await db.setting.findUnique({ where: { key: KEY } });
    const raw = (row?.value ?? {}) as Record<string, string>;
    const next: Record<string, string> = {};
    for (const [k, v] of Object.entries(raw)) {
      if (typeof v !== "string" || !v) continue;
      try {
        next[k] = FIELDS.get(k)?.secret ? openSecret(v).toString("utf8") : v;
      } catch {
        console.error(`[secrets] could not open ${k} (AUTH_SECRET changed?)`);
      }
    }
    cache = next;
    loadedAt = Date.now();
  } catch (e) {
    console.error("[secrets] load failed", (e as Error).message);
  }
}

export function secret(name: string): string {
  return cache[name] || process.env[name] || "";
}

/** Where a value comes from, for the admin page (never returns the secret itself). */
export function secretStatus(name: string) {
  const f = FIELDS.get(name);
  const admin = cache[name];
  const env = process.env[name];
  const value = admin || env || "";
  return {
    source: admin ? ("admin" as const) : env ? ("env" as const) : ("none" as const),
    preview: !value ? "" : f?.secret ? `••••${value.slice(-4)}` : value,
  };
}

/** Save from the admin form: empty = keep, "-" = clear. */
export async function saveSecrets(patch: Record<string, string>) {
  const row = await db.setting.findUnique({ where: { key: KEY } });
  const stored = { ...((row?.value ?? {}) as Record<string, string>) };
  for (const [k, raw] of Object.entries(patch)) {
    const f = FIELDS.get(k);
    if (!f) continue;
    const v = raw.trim();
    if (!v) continue;
    if (v === "-") delete stored[k];
    else stored[k] = f.secret ? sealSecret(Buffer.from(v, "utf8")) : v;
  }
  await db.setting.upsert({ where: { key: KEY }, create: { key: KEY, value: stored }, update: { value: stored } });
  await loadSecrets(true);
}

import { describe, expect, it, beforeAll, vi } from "vitest";
import crypto from "node:crypto";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn(), headers: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("next/cache", () => ({ unstable_cache: (f: unknown) => f, revalidateTag: vi.fn(), revalidatePath: vi.fn() }));

beforeAll(() => {
  process.env.AUTH_SECRET = "x".repeat(40);
  process.env.BUNNY_LIBRARY_ID = "123";
  process.env.BUNNY_TOKEN_KEY = "tok-key";
});

describe("HLS key sealing", () => {
  it("round-trips and never stores the raw key", async () => {
    const { sealSecret, openSecret } = await import("@/lib/academy/crypto");
    const key = crypto.randomBytes(16);
    const sealed = sealSecret(key);
    expect(sealed).not.toContain(key.toString("hex"));
    expect(openSecret(sealed).equals(key)).toBe(true);
  });
  it("rejects a tampered value", async () => {
    const { sealSecret, openSecret } = await import("@/lib/academy/crypto");
    const [iv, tag, enc] = sealSecret(crypto.randomBytes(16)).split(".");
    const bad = Buffer.from(enc, "base64url");
    bad[0] ^= 1;
    expect(() => openSecret([iv, tag, bad.toString("base64url")].join("."))).toThrow();
  });
});

describe("video provider", () => {
  it("signs Bunny embeds as sha256(key + videoId + expires)", async () => {
    const { bunnyEmbedUrl } = await import("@/lib/academy/video");
    const u = new URL(bunnyEmbedUrl("vid-1"));
    const exp = u.searchParams.get("expires")!;
    expect(u.pathname).toBe("/embed/123/vid-1");
    expect(u.searchParams.get("token")).toBe(crypto.createHash("sha256").update("tok-key" + "vid-1" + exp).digest("hex"));
    expect(Number(exp)).toBeGreaterThan(Date.now() / 1000);
  });
  it("switches with VIDEO_PROVIDER and refuses lessons without a video", async () => {
    const { playbackFor } = await import("@/lib/academy/video");
    const lesson = { id: "l1", awsPrefix: "courses/l1/1", hlsKeyEnc: "x", bunnyVideoId: null };
    process.env.VIDEO_PROVIDER = "aws";
    expect(playbackFor(lesson)).toEqual({ kind: "hls", src: "/api/learn/hls/l1" });
    process.env.VIDEO_PROVIDER = "bunny";
    expect(playbackFor(lesson).kind).toBe("none");
    expect(playbackFor({ ...lesson, bunnyVideoId: "g" }).kind).toBe("iframe");
    delete process.env.VIDEO_PROVIDER;
  });
});

describe("login redirect safety", () => {
  it("only allows same-site relative paths", async () => {
    const { safeNext } = await import("@/lib/academy/auth");
    expect(safeNext("/checkout/x")).toBe("/checkout/x");
    for (const bad of ["https://evil.com", "//evil.com", String.raw`/\evil.com`, "", undefined]) expect(safeNext(bad)).toBe("/academy/my-courses");
  });
});

describe("academy landing content", () => {
  it("default showcase passes its own admin validation", async () => {
    const { DEFAULT_SHOWCASE, showcaseSchema } = await import("@/lib/academy/showcase");
    expect(showcaseSchema.safeParse(DEFAULT_SHOWCASE).success).toBe(true);
    expect(showcaseSchema.safeParse({ ...DEFAULT_SHOWCASE, styles: [{ ...DEFAULT_SHOWCASE.styles[0], examples: [{ platform: "instagram", id: "x\"><script>", title: "t" }] }] }).success).toBe(false);
  });
});

describe("live stats", () => {
  it("formats live numbers compactly", async () => {
    const { compact } = await import("@/lib/academy/live");
    expect(compact(89123)).toEqual({ value: 89.123, suffix: "K", decimals: 1 });
    expect(compact(3250)).toEqual({ value: 3.25, suffix: "K", decimals: 2 });
    expect(compact(4_812_000)).toMatchObject({ suffix: "M", decimals: 2 });
  });
  it("swaps in live values, keeps admin values when a source is missing, and extends the growth chart", async () => {
    const { applyLive } = await import("@/lib/academy/live");
    const { DEFAULT_SHOWCASE } = await import("@/lib/academy/showcase");
    const live = {
      fetchedAt: "2027-01-05T10:00:00Z", igFollowers: { dwarakdiaries: 120500 }, igReelViews: { DfyQaC3RGTU: 5_100_000 },
      yt: {}, ytVideoViews: { "26NN_9BWY1s": 41_200 }, errors: [],
    };
    const r = applyLive(DEFAULT_SHOWCASE, live, [{ date: "2027-01-05", followers: 120500 }]);
    expect(r.show.stats[0]).toMatchObject({ value: 120.5, suffix: "K" });
    expect(r.show.stats[3]).toEqual(DEFAULT_SHOWCASE.stats[3]); // no YouTube key → admin number stays
    expect(r.liveKeys).toEqual([0, 2]);
    expect(r.show.growth.points.at(-1)).toEqual({ date: "5 Jan", followers: 120500 });
    const yt = r.show.styles.find((s) => s.key === "longform")!.examples.find((e) => e.id === "26NN_9BWY1s")!;
    expect(yt.stat).toBe("41.2K views");
    expect(applyLive(DEFAULT_SHOWCASE, null, []).fetchedAt).toBeNull();
  });
  it("2D long-form examples don't include the Ayyappa Pooja film", async () => {
    const { DEFAULT_SHOWCASE } = await import("@/lib/academy/showcase");
    expect(DEFAULT_SHOWCASE.styles.flatMap((s) => s.examples).some((e) => e.id === "MBCBWwQDb5U")).toBe(false);
  });
});

describe("admin-editable keys", () => {
  it("seals secret values, keeps env as fallback, '-' clears, blank keeps", async () => {
    vi.resetModules();
    let stored: Record<string, string> = {};
    vi.doMock("@/lib/db", () => ({
      db: {
        setting: {
          findUnique: async () => ({ value: stored }),
          upsert: async ({ update }: { update: { value: Record<string, string> } }) => { stored = update.value; },
        },
      },
    }));
    process.env.RAZORPAY_KEY_ID = "rzp_test_env";
    const { saveSecrets, secret, secretStatus } = await import("@/lib/secrets");
    expect(secret("RAZORPAY_KEY_ID")).toBe("rzp_test_env");
    await saveSecrets({ RAZORPAY_KEY_ID: "rzp_live_admin", RAZORPAY_KEY_SECRET: "topsecret123", BOGUS: "x" });
    expect(stored.RAZORPAY_KEY_ID).toBe("rzp_live_admin");
    expect(stored.RAZORPAY_KEY_SECRET).not.toContain("topsecret"); // sealed at rest
    expect(stored.BOGUS).toBeUndefined();
    expect(secret("RAZORPAY_KEY_SECRET")).toBe("topsecret123");
    expect(secretStatus("RAZORPAY_KEY_SECRET")).toEqual({ source: "admin", preview: "••••t123" });
    await saveSecrets({ RAZORPAY_KEY_SECRET: "", RAZORPAY_KEY_ID: "-" });
    expect(secret("RAZORPAY_KEY_SECRET")).toBe("topsecret123");
    expect(secret("RAZORPAY_KEY_ID")).toBe("rzp_test_env");
    delete process.env.RAZORPAY_KEY_ID;
    vi.doUnmock("@/lib/db");
  });
});

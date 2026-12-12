import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: {} }));

import { youtubeId } from "@/lib/academy/youtube";
import { DEFAULT_SHOWCASE, showcaseSchema } from "@/lib/academy/showcase";
import { stockLeft } from "@/lib/pricing";

describe("youtubeId (admin trailer link)", () => {
  it("accepts every common YouTube link shape and bare ids", () => {
    for (const link of [
      "dQw4w9WgXcQ",
      "https://youtu.be/dQw4w9WgXcQ",
      "https://youtu.be/dQw4w9WgXcQ?si=abc",
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10s",
      "https://m.youtube.com/watch?v=dQw4w9WgXcQ",
      "https://www.youtube.com/shorts/dQw4w9WgXcQ",
      "https://www.youtube.com/embed/dQw4w9WgXcQ",
      "https://www.youtube.com/live/dQw4w9WgXcQ",
    ]) expect(youtubeId(link)).toBe("dQw4w9WgXcQ");
  });
  it("empty means no trailer", () => expect(youtubeId("  ")).toBe(""));
  it("rejects non-YouTube links and junk", () => {
    expect(youtubeId("https://evil.example/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(youtubeId("https://www.instagram.com/reel/abc123/")).toBeNull();
    expect(youtubeId("<script>")).toBeNull();
  });
});

describe("showcase schema: trailer + system steps", () => {
  it("old saved settings (no trailer/steps) still parse, with the default steps", () => {
    const old = JSON.parse(JSON.stringify(DEFAULT_SHOWCASE));
    delete old.steps;
    delete old.hero.trailerId;
    const p = showcaseSchema.parse(old);
    expect(p.hero.trailerId).toBe("");
    expect(p.steps.at(-1)).toBe("Views");
  });
  it("an empty steps list is kept (hides the strip)", () => {
    expect(showcaseSchema.parse({ ...DEFAULT_SHOWCASE, steps: [] }).steps).toEqual([]);
  });
  it("rejects a trailer id with unsafe characters and more than 10 steps", () => {
    expect(showcaseSchema.safeParse({ ...DEFAULT_SHOWCASE, hero: { ...DEFAULT_SHOWCASE.hero, trailerId: "a\"><x" } }).success).toBe(false);
    expect(showcaseSchema.safeParse({ ...DEFAULT_SHOWCASE, steps: Array(11).fill("x") }).success).toBe(false);
  });
});

describe("early-bird seats left (real, from paid orders)", () => {
  it("is hidden without a limit and never negative", () => {
    expect(stockLeft({ stockLimit: null, soldCount: 5 })).toBeNull();
    expect(stockLeft({ stockLimit: 50, soldCount: 12 })).toBe(38);
    expect(stockLeft({ stockLimit: 50, soldCount: 60 })).toBe(0);
  });
});

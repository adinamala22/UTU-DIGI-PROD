/**
 * Screenshots + short screen recordings of the academy (local dev server) for the promo reel and course thumbnails.
 *   npx tsx scripts/capture-academy-screens.mts [outDir]
 * Uses the LOCAL demo student from seed-academy-demo.mts. Prints one OK/FAIL line.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium, type Page } from "@playwright/test";
import { DEMO_STUDENT } from "./demo-student.mts";

const BASE = process.env.CAPTURE_BASE || "http://localhost:3000";
const OUT = path.resolve(process.argv[2] || "screens");
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const shots: string[] = [];
async function snap(page: Page, name: string, full = false) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1200);
  const f = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: f, fullPage: full });
  shots.push(f);
}

for (const [tag, viewport, scale] of [["phone", { width: 412, height: 915 }, 2.625], ["desktop", { width: 1440, height: 900 }, 1]] as const) {
  // recordings: phone = 9:16 for reels
  const ctx = await browser.newContext({
    viewport, deviceScaleFactor: scale, isMobile: tag === "phone", hasTouch: tag === "phone",
    recordVideo: { dir: path.join(OUT, `video-${tag}`), size: tag === "phone" ? { width: 720, height: 1600 } : { width: 1440, height: 900 } },
  });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/academy`);
  await snap(page, `${tag}-01-landing-hero`);
  // slow scroll through the landing page for the recording
  for (let y = 0; y < 9000; y += 120) {
    await page.mouse.wheel(0, 120);
    await page.waitForTimeout(90);
  }
  await snap(page, `${tag}-02-landing-full`, true);
  await page.goto(`${BASE}/academy/login?next=/academy/my-courses`);
  await page.getByLabel("Email").fill(DEMO_STUDENT.email);
  await page.getByLabel("Password").fill(DEMO_STUDENT.password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL(/my-courses/);
  await snap(page, `${tag}-03-my-courses`);
  const first = page.getByRole("link", { name: /Continue|Start|Open/ }).first();
  if (await first.count()) {
    await first.click();
    await page.waitForURL(/\/learn\//);
    await snap(page, `${tag}-04-lesson`);
  }
  await page.goto(`${BASE}/academy/community`);
  await snap(page, `${tag}-05-community`);
  const post = page.getByRole("heading", { name: /Audit says FAIL/ });
  if (await post.count()) {
    await post.click();
    await page.waitForURL(/community\/.+/);
    await snap(page, `${tag}-06-community-post`);
  }
  await ctx.close();
}
await browser.close();
console.log(`OK ${shots.length} screenshots + 2 recordings → ${OUT}`);

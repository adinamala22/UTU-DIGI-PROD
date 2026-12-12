import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import type { Browser, Page } from "@playwright/test";
import { test, expect, db, uid } from "./helpers";
import { sealSecret } from "../src/lib/academy/crypto";

// Academy tests run as anonymous visitors, not as the admin.
test.use({ storageState: { cookies: [], origins: [] } });

const SLUG = "e2e-ai-studio-course";
const PW = "Str0ng-pass-123";
// fixed key: several workers share one test DB, so every worker must agree on it
const KEY = crypto.createHash("sha256").update("e2e-academy-hls-key").digest().subarray(0, 16);
let ids: { course: string; preview: string; lesson: string; later: string };

test.beforeAll(async () => {
  const existing = await db.course.findUnique({ where: { slug: SLUG }, include: { modules: { include: { lessons: true } } } });
  if (existing) {
    const ls = existing.modules.flatMap((m) => m.lessons);
    ids = { course: existing.id, preview: ls[0].id, lesson: ls[1].id, later: ls[2].id };
    return;
  }
  const product = await db.product.create({
    data: { slug: SLUG, title: "AI Content Studio", price: 79900, compareAtPrice: 299900, status: "LIVE", deliveryType: "COURSE", allowedGateways: ["youpi"], features: ["3D devotional reels"] },
  });
  const course = await db.course.create({ data: { productId: product.id, slug: SLUG, title: "AI Content Studio", tagline: "Build a faceless channel with AI" } });
  const m1 = await db.courseModule.create({ data: { courseId: course.id, title: "Setup", sortOrder: 0 } });
  const m2 = await db.courseModule.create({ data: { courseId: course.id, title: "Advanced", sortOrder: 1, unlockAfterDays: 7 } });
  const preview = await db.lesson.create({ data: { moduleId: m1.id, title: "Welcome (free)", sortOrder: 0, isPreview: true } });
  const lesson = await db.lesson.create({
    data: { moduleId: m1.id, title: "Install the studio", sortOrder: 1, awsPrefix: "courses/e2e/1", hlsKeyEnc: sealSecret(KEY) },
  });
  const later = await db.lesson.create({ data: { moduleId: m2.id, title: "Drip lesson", sortOrder: 0 } });
  ids = { course: course.id, preview: preview.id, lesson: lesson.id, later: later.id };
});

async function makeStudent(verified = true) {
  const email = `e2e+stu-${uid()}@example.com`;
  const s = await db.student.create({
    data: { email, name: "Test Student", phone: "9876543210", passwordHash: await bcrypt.hash(PW, 4), emailVerifiedAt: verified ? new Date() : null },
  });
  return s;
}

async function login(page: Page, email: string, next = "/academy/my-courses") {
  await page.goto(`/academy/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PW);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/academy/login"));
}

async function newPage(browser: Browser) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": `10.9.${(Math.random() * 250) | 0}.${(Math.random() * 250) | 0}` } });
  return ctx.newPage();
}

test("landing shows the course; Buy asks for an account first", async ({ page }) => {
  await page.goto("/academy");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("actually grows");
  await expect(page.getByTestId("course-name")).toHaveText("AI Content Studio");
  await expect(page.locator("summary", { hasText: "Setup" }).first()).toBeVisible();
  // "The system" strip ends in Views; no fake seat counter without a real stock limit
  await expect(page.getByTestId("system-steps")).toContainText("Views");
  await expect(page.getByTestId("seats-left")).toHaveCount(0);
  await page.getByRole("link", { name: "Buy course" }).first().click();
  await expect(page).toHaveURL(/\/academy\/signup\?next=%2Fcheckout%2F/);
});

test("full purchase: signup → pay → enrolled → verify → watch", async ({ page }) => {
  const email = `e2e+buy-${uid()}@example.com`;
  await page.goto(`/checkout/${SLUG}`);
  await page.getByLabel("Full name").fill("Ravi Kumar");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("WhatsApp number").fill("9876543210");
  await page.getByLabel(/^Password/).fill(PW);
  await page.getByRole("button", { name: /Create account/ }).click();

  // back on checkout, email locked to the account
  await expect(page).toHaveURL(new RegExp(`/checkout/${SLUG}`));
  const emailBox = page.getByLabel(/your academy login/);
  await expect(emailBox).toHaveValue(email);
  await expect(emailBox).toHaveAttribute("readonly", "");
  await page.getByRole("button", { name: /^Pay ₹/ }).click();
  await expect(page.getByText("MOCK YouPI checkout")).toBeVisible();
  await page.getByRole("button", { name: /Simulate UPI payment/ }).click();
  await expect(page.getByRole("heading", { name: /You.re in!/ })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("link", { name: /Access now/ })).toHaveAttribute("href", /\/academy\/my-courses$/);

  const student = await db.student.findUniqueOrThrow({ where: { email }, include: { enrollments: true, orders: true } });
  expect(student.enrollments).toHaveLength(1);
  expect(student.orders[0].studentId).toBe(student.id);

  // not verified yet → locked
  await page.goto(`/academy/learn/${SLUG}/${ids.lesson}`);
  await expect(page.getByText("Confirm your email first").first()).toBeVisible();

  await db.student.update({ where: { id: student.id }, data: { emailVerifiedAt: new Date() } });
  await page.goto("/academy/my-courses");
  await page.getByRole("link", { name: /AI Content Studio/ }).click();
  await expect(page).toHaveURL(new RegExp(`/academy/learn/${SLUG}/`));
  await page.goto(`/academy/learn/${SLUG}/${ids.lesson}`);
  // watermark with the buyer's email is on the player, no download/PiP controls
  await expect(page.locator("[aria-hidden]").getByText(email).first()).toBeAttached();
  const video = page.locator("video");
  await expect(video).toHaveAttribute("controlslist", /nodownload/);
  await expect(video).toHaveAttribute("disablepictureinpicture", "");

  // key endpoint returns the exact 16-byte key to the enrolled student only
  const res = await page.request.get(`/api/learn/key/${ids.lesson}`, { headers: { "sec-fetch-site": "same-origin" } });
  expect(res.status()).toBe(200);
  expect(Buffer.from(await res.body()).equals(KEY)).toBe(true);

  // progress in the lesson sidebar
  await expect(page.getByTestId("course-progress")).toContainText("0% complete · 0 of 3 lessons");

  // "Ask a doubt" opens the community form with this lesson filled in
  await page.getByTestId("ask-doubt").click();
  await expect(page).toHaveURL(/\/academy\/community\?ask=/);
  await expect(page.getByLabel("Details")).toHaveValue(/Lesson: Setup → Install the studio/);

  // "Complete & continue" marks the lesson done and opens the next one
  await page.goto(`/academy/learn/${SLUG}/${ids.lesson}`);
  await page.getByRole("button", { name: /Complete & continue/ }).click();
  await expect(page).toHaveURL(new RegExp(`/academy/learn/${SLUG}/${ids.later}`));
  // drip module is locked
  await expect(page.getByText("This module unlocks later")).toBeVisible();
  await expect(page.getByTestId("course-progress")).toContainText("33% complete · 1 of 3 lessons");
});

test("API refuses keys and playlists to visitors and non-buyers", async ({ page, request }) => {
  expect((await request.get(`/api/learn/key/${ids.lesson}`)).status()).toBe(401);
  expect((await request.get(`/api/learn/hls/${ids.lesson}`)).status()).toBe(401);
  expect((await request.post("/api/checkout", { data: { slug: SLUG, name: "X Y", email: "a@b.co", gateway: "youpi" } })).status()).toBe(401);

  const s = await makeStudent();
  await login(page, s.email);
  expect((await page.request.get(`/api/learn/key/${ids.lesson}`, { headers: { "sec-fetch-site": "same-origin" } })).status()).toBe(403);
  await page.goto(`/academy/learn/${SLUG}/${ids.lesson}`);
  await expect(page).toHaveURL(new RegExp(`/academy/course/${SLUG}`));
  // other sites can't fetch the key even with cookies
  expect((await page.request.get(`/api/learn/key/${ids.lesson}`, { headers: { "sec-fetch-site": "cross-site" } })).status()).toBe(403);
  // free preview is open to everyone
  await page.goto(`/academy/learn/${SLUG}/${ids.preview}`);
  await expect(page.getByRole("heading", { name: "Welcome (free)" })).toBeVisible();
});

test("max 2 devices: a 3rd login signs out the oldest", async ({ browser }) => {
  const s = await makeStudent();
  const [p1, p2, p3] = [await newPage(browser), await newPage(browser), await newPage(browser)];
  await login(p1, s.email);
  await login(p2, s.email);
  await login(p3, s.email);
  await p1.goto("/academy/my-courses");
  await expect(p1).toHaveURL(/\/academy\/login/);
  await p2.goto("/academy/my-courses");
  await expect(p2).toHaveURL(/\/academy\/my-courses/);
});

test("one stream at a time per account", async ({ browser }) => {
  const s = await makeStudent();
  await db.enrollment.create({ data: { studentId: s.id, courseId: ids.course } });
  const a = await newPage(browser);
  const b = await newPage(browser);
  await login(a, s.email);
  await login(b, s.email);
  const beat = (p: Page, claim = false) => p.request.post("/api/learn/beat", { data: { lessonId: ids.lesson, claim, position: 10, duration: 100 } }).then((r) => r.json());
  expect((await beat(a, true)).ok).toBe(true);
  expect((await beat(b)).stop).toBe(true);
  expect((await beat(b, true)).ok).toBe(true);
  expect((await beat(a)).stop).toBe(true);
});

test("revoking the enrollment removes access at once", async ({ page }) => {
  const s = await makeStudent();
  const e = await db.enrollment.create({ data: { studentId: s.id, courseId: ids.course } });
  await login(page, s.email);
  expect((await page.request.get(`/api/learn/key/${ids.lesson}`, { headers: { "sec-fetch-site": "same-origin" } })).status()).toBe(200);
  await db.enrollment.update({ where: { id: e.id }, data: { revoked: true } });
  expect((await page.request.get(`/api/learn/key/${ids.lesson}`, { headers: { "sec-fetch-site": "same-origin" } })).status()).toBe(403);
});

test("login locks after repeated wrong passwords", async ({ page }) => {
  const s = await makeStudent();
  for (let i = 0; i < 8; i++) {
    await page.goto("/academy/login");
    await page.getByLabel("Email").fill(s.email);
    await page.getByLabel("Password").fill("wrong-password-x");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.locator("p[role=alert]")).toBeVisible();
  }
  await page.getByLabel("Password").fill(PW);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.locator("p[role=alert]")).toContainText(/Too many attempts/);
});

test.describe("admin: founder profile", () => {
  test.use({ storageState: "e2e/.auth/admin.json" });
  test("LinkedIn + GitHub saved in admin appear on the academy page", async ({ page }) => {
    await page.goto("/admin/academy");
    await page.getByLabel("Name", { exact: true }).fill("Adithya Test");
    await page.getByLabel("LinkedIn URL").fill("linkedin.com/in/e2e-founder");
    await page.getByLabel("GitHub URL").fill("https://github.com/e2e-founder");
    await page.getByRole("button", { name: "Save founder profile" }).click();
    await expect(page.getByText("Saved. The founder section is updated.")).toBeVisible();

    await page.goto("/academy");
    await expect(page.getByRole("heading", { name: "Adithya Test" })).toBeVisible();
    await expect(page.locator('a[aria-label="LinkedIn"]')).toHaveAttribute("href", "https://linkedin.com/in/e2e-founder");
    await expect(page.locator('a[aria-label="GitHub"]')).toHaveAttribute("href", "https://github.com/e2e-founder");
    // no API keys in tests → admin numbers with "as of" wording, no LIVE badge
    await expect(page.getByText(/as of/)).toBeVisible();

    // a bad link is refused
    await page.goto("/admin/academy");
    await page.getByLabel("GitHub URL").fill("https://evil.example.com/x");
    await page.getByRole("button", { name: "Save founder profile" }).click();
    await expect(page.getByText(/GitHub: use a https/)).toBeVisible();
    await page.getByRole("button", { name: /Reset everything/ }).click();
  });

  test("trailer link + system steps saved in admin appear on the course page", async ({ page }) => {
    await page.goto("/admin/academy");
    await page.getByLabel(/Course trailer/).fill("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=5s");
    await page.getByLabel(/steps \(one per line/).fill("Topic\nScript\nVoice\nE2E render\nViews");
    await page.getByRole("button", { name: "Save trailer & steps" }).click();
    await expect(page.getByText("Saved. The course page now shows")).toBeVisible();

    await page.goto(`/academy/course/${SLUG}`);
    const trailer = page.getByTestId("hero-trailer");
    await expect(trailer.locator("img")).toHaveAttribute("src", /i\.ytimg\.com\/vi\/dQw4w9WgXcQ\//);
    await expect(trailer.locator("iframe")).toHaveCount(0); // nothing loads until tapped
    await trailer.getByRole("button", { name: /Play the course trailer/ }).click();
    await expect(trailer.locator("iframe")).toHaveAttribute("src", /youtube-nocookie\.com\/embed\/dQw4w9WgXcQ/);
    await expect(page.getByTestId("system-steps")).toContainText("E2E render");

    // a non-YouTube link is refused; clearing the box removes the trailer again
    await page.goto("/admin/academy");
    await page.getByLabel(/Course trailer/).fill("https://evil.example.com/watch?v=dQw4w9WgXcQ");
    await page.getByRole("button", { name: "Save trailer & steps" }).click();
    await expect(page.getByText(/doesn't look like a YouTube link/)).toBeVisible();
    await page.getByLabel(/Course trailer/).fill("");
    await page.getByLabel(/steps \(one per line/).fill("Topic\nScript\nAI voice\n3D scenes\nQA check\nPublish\nViews");
    await page.getByRole("button", { name: "Save trailer & steps" }).click();
    await expect(page.getByText("Saved. The course page now shows")).toBeVisible();
  });
});

test("community: only students get in; ask a doubt, reply, like, mark solved, reports hide", async ({ browser }) => {
  test.setTimeout(180_000);
  // a visitor and a non-buyer are kept out
  const anon = await newPage(browser);
  await anon.goto("/academy/community");
  await expect(anon.getByRole("main").getByRole("link", { name: "Log in" })).toBeVisible();
  const outsider = await makeStudent();
  await login(anon, outsider.email, "/academy/community");
  await expect(anon.getByText("The community is for students of the course")).toBeVisible();

  const asker = await makeStudent();
  const helper = await makeStudent();
  await db.enrollment.createMany({ data: [asker, helper].map((s) => ({ studentId: s.id, courseId: ids.course })) });

  const a = await newPage(browser);
  await login(a, asker.email, "/academy/community");
  await a.getByText("Ask a doubt or share your result").click();
  const title = `Audit step fails ${uid()}`;
  await a.getByLabel("Title").fill(title);
  await a.getByLabel("Details").fill("The audit says FAIL on shot 3. What should I check first?");
  await a.getByRole("button", { name: "Post" }).click();
  await expect(a.getByRole("heading", { level: 1, name: title })).toBeVisible();
  const postUrl = a.url();

  const h = await newPage(browser);
  await login(h, helper.email, "/academy/community");
  await h.getByRole("link", { name: new RegExp(title) }).click();
  await h.getByLabel("Reply").fill("Check the camera target on shot 3, it was inside the wall for me.");
  await h.getByRole("button", { name: "Reply" }).click();
  await expect(h.getByText("inside the wall for me")).toBeVisible();
  await h.locator('button[aria-pressed="false"]').click();
  await expect(h.locator('button[aria-pressed="true"]')).toContainText("1");

  await a.goto(postUrl);
  await a.getByRole("button", { name: "✓ This solved it" }).click();
  await expect(a.getByText("Solution")).toBeVisible();
  await a.goto("/academy/community?sort=unsolved");
  await expect(a.getByText(title)).toHaveCount(0);

  // one report per student; 3 different students hide the post
  const postId = postUrl.split("/").pop()!;
  await h.goto(postUrl);
  await h.getByRole("button", { name: "Report" }).first().click();
  await h.goto(postUrl);
  await h.getByRole("button", { name: "Report" }).first().click();
  expect((await db.communityPost.findUniqueOrThrow({ where: { id: postId } })).reportCount).toBe(1);
  const others = await Promise.all([makeStudent(), makeStudent()]);
  await db.enrollment.createMany({ data: others.map((s) => ({ studentId: s.id, courseId: ids.course })) });
  for (const o of others) {
    const p = await newPage(browser);
    await login(p, o.email, new URL(postUrl).pathname);
    await p.getByRole("button", { name: "Report" }).first().click();
    await p.waitForLoadState("networkidle");
  }
  expect((await db.communityPost.findUniqueOrThrow({ where: { id: postId } })).hidden).toBe(true);
  await h.goto("/academy/community");
  await expect(h.getByText(title)).toHaveCount(0);
});

test.describe("admin: community moderation", () => {
  test.use({ storageState: "e2e/.auth/admin.json" });
  test("admin pins an announcement, replies as Founder, approves a hidden post and blocks a student", async ({ page, browser }) => {
    const s = await makeStudent();
    await db.enrollment.create({ data: { studentId: s.id, courseId: ids.course } });
    const flagged = await db.communityPost.create({ data: { studentId: s.id, category: "GENERAL", title: `Flagged ${uid()}`, body: "reported three times", hidden: true, reportCount: 3 } });

    await page.goto("/admin/community?view=reported");
    const row = page.locator("li", { hasText: flagged.title });
    await expect(row.getByText("HIDDEN")).toBeVisible();
    await row.getByRole("button", { name: "Approve / unhide" }).click();
    await expect(page.locator("li", { hasText: flagged.title })).toHaveCount(0);
    expect((await db.communityPost.findUniqueOrThrow({ where: { id: flagged.id } })).hidden).toBe(false);

    const ann = `Welcome ${uid()}`;
    await page.getByPlaceholder(/Title, e.g. New lesson/).fill(ann);
    await page.getByPlaceholder("Message").fill("Introduce yourself below.");
    await page.getByRole("button", { name: "Post", exact: true }).click();
    await page.goto("/admin/community?view=all");
    const annRow = page.locator("li", { hasText: ann });
    await expect(annRow.getByText("PINNED")).toBeVisible();
    await annRow.getByPlaceholder("Reply as Founder…").fill("Glad you're here!");
    await annRow.getByRole("button", { name: "Reply" }).click();

    const st = await newPage(browser);
    await login(st, s.email, "/academy/community");
    await expect(st.locator("a", { hasText: ann }).getByText("Pinned")).toBeVisible();
    await st.locator("a", { hasText: ann }).click();
    await expect(st.getByText("Glad you're here!")).toBeVisible();

    await page.goto("/admin/community?view=all");
    await page.locator("li", { hasText: flagged.title }).getByRole("button", { name: "Block from community" }).click();
    await expect(page.locator("li", { hasText: flagged.title }).getByRole("button", { name: "Unblock student" })).toBeVisible();
    await st.goto("/academy/community");
    await expect(st.getByText("Your community access is paused")).toBeVisible();
    await db.communityPost.deleteMany({ where: { byFounder: true, title: ann } });
  });
});

test.describe("admin: integrations & branding", () => {
  test.use({ storageState: "e2e/.auth/admin.json" });
  test("keys saved in admin take effect without redeploy; secrets are never shown back", async ({ page }) => {
    await page.goto("/admin/integrations");
    const handle = page.getByLabel("YouTube handle");
    await handle.fill("@E2EChannel");
    const token = page.getByLabel("YouTube Data API key");
    await token.fill("AIza-e2e-secret-value-9876");
    await page.locator("form", { has: handle }).getByRole("button", { name: "Save" }).click();
    await expect(page.getByText(/Saved 2 field/)).toBeVisible();
    await page.reload();
    await expect(page.getByLabel("YouTube handle")).toHaveAttribute("placeholder", "@E2EChannel");
    await expect(page.getByLabel("YouTube Data API key")).toHaveAttribute("placeholder", "••••9876");
    expect(await page.content()).not.toContain("AIza-e2e-secret-value");
    // admin academy page now reports YouTube as connected
    await page.goto("/admin/academy");
    await expect(page.getByText("YouTube Data API connected")).toBeVisible();
    // clear both again
    await page.goto("/admin/integrations");
    await page.getByLabel("YouTube handle").fill("-");
    await page.getByLabel("YouTube Data API key").fill("-");
    await page.locator("form", { has: page.getByLabel("YouTube handle") }).getByRole("button", { name: "Save" }).click();
    await expect(page.getByText(/Saved 2 field/)).toBeVisible();
  });

  test("academy name set in admin shows in the header", async ({ page }) => {
    await page.goto("/admin/academy");
    await page.getByLabel("Academy name").fill("DDA Studio E2E");
    await page.getByLabel(/Tagline/).fill("by Dwarak Diaries");
    await page.getByRole("button", { name: "Save name & logo" }).click();
    await expect(page.getByText("The academy name is updated everywhere")).toBeVisible();
    await page.goto("/academy");
    await expect(page.locator("header")).toContainText("DDA Studio E2E");
    await expect(page).toHaveTitle(/DDA Studio E2E/);
    await page.goto("/admin/academy");
    await page.getByRole("button", { name: /Reset everything/ }).click();
  });
});

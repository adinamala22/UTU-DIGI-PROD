"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit, requireAdmin } from "@/lib/auth";
import { uploadPrivate, uploadPublic } from "@/lib/storage";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const int = (fd: FormData, k: string) => Math.max(0, Math.round(Number(fd.get(k) || 0)) || 0);
const ref = (id: string) => revalidatePath(`/admin/courses/${id}`);

export async function createCourse(fd: FormData) {
  const admin = await requireAdmin();
  const product = await db.product.findUnique({ where: { id: str(fd, "productId") } });
  if (!product || product.deliveryType !== "COURSE") throw new Error("Pick a product whose delivery type is Online course");
  const course = await db.course.create({ data: { productId: product.id, slug: product.slug, title: product.title, tagline: product.subtitle } });
  await audit(admin.email, "course.create", course.id);
  redirect(`/admin/courses/${course.id}`);
}

export async function saveCourse(fd: FormData) {
  await requireAdmin();
  const id = str(fd, "id");
  const d = z.object({ title: z.string().min(2).max(140), tagline: z.string().max(240), coverUrl: z.string().max(500) })
    .parse({ title: str(fd, "title"), tagline: str(fd, "tagline"), coverUrl: str(fd, "coverUrl") });
  await db.course.update({ where: { id }, data: { title: d.title, tagline: d.tagline || null, coverUrl: d.coverUrl || null } });
  ref(id);
}

export async function addModule(fd: FormData) {
  await requireAdmin();
  const courseId = str(fd, "courseId");
  const count = await db.courseModule.count({ where: { courseId } });
  await db.courseModule.create({ data: { courseId, title: str(fd, "title") || `Module ${count + 1}`, sortOrder: count, unlockAfterDays: int(fd, "unlockAfterDays") } });
  ref(courseId);
}

export async function saveModule(fd: FormData) {
  await requireAdmin();
  const m = await db.courseModule.update({
    where: { id: str(fd, "id") },
    data: { title: str(fd, "title"), sortOrder: int(fd, "sortOrder"), unlockAfterDays: int(fd, "unlockAfterDays") },
  });
  ref(m.courseId);
}

export async function deleteModule(fd: FormData) {
  const admin = await requireAdmin();
  const m = await db.courseModule.delete({ where: { id: str(fd, "id") } });
  await audit(admin.email, "course.module.delete", m.id, { title: m.title });
  ref(m.courseId);
}

export async function addLesson(fd: FormData) {
  await requireAdmin();
  const moduleId = str(fd, "moduleId");
  const m = await db.courseModule.findUniqueOrThrow({ where: { id: moduleId } });
  const count = await db.lesson.count({ where: { moduleId } });
  await db.lesson.create({ data: { moduleId, title: str(fd, "title") || `Lesson ${count + 1}`, sortOrder: count } });
  ref(m.courseId);
}

export async function saveLesson(fd: FormData) {
  await requireAdmin();
  const l = await db.lesson.update({
    where: { id: str(fd, "id") },
    data: {
      title: str(fd, "title"),
      sortOrder: int(fd, "sortOrder"),
      durationSec: int(fd, "durationMin") * 60 || undefined,
      isPreview: fd.get("isPreview") === "on",
      body: str(fd, "body"),
      bunnyVideoId: str(fd, "bunnyVideoId") || null,
    },
    include: { module: true },
  });
  ref(l.module.courseId);
}

export async function deleteLesson(fd: FormData) {
  const admin = await requireAdmin();
  const l = await db.lesson.delete({ where: { id: str(fd, "id") }, include: { module: true } });
  await audit(admin.email, "course.lesson.delete", l.id, { title: l.title });
  ref(l.module.courseId);
}

export async function addResource(fd: FormData) {
  await requireAdmin();
  const courseId = str(fd, "courseId");
  const file = fd.get("file");
  if (!(file instanceof File) || !file.size) throw new Error("Choose a file");
  const up = await uploadPrivate(file);
  await db.resource.create({ data: { courseId, lessonId: str(fd, "lessonId") || null, title: str(fd, "title") || file.name, storageKey: up.key, fileName: up.fileName } });
  ref(courseId);
}

export async function deleteResource(fd: FormData) {
  await requireAdmin();
  const r = await db.resource.delete({ where: { id: str(fd, "id") } });
  ref(r.courseId);
}

/* ------------------------------ students ------------------------------ */

export async function grantCourse(fd: FormData) {
  const admin = await requireAdmin();
  const email = str(fd, "email").toLowerCase();
  const courseId = str(fd, "courseId");
  const student = await db.student.findUnique({ where: { email } });
  if (!student) throw new Error("No academy account with that email. Ask the student to sign up first.");
  await db.enrollment.upsert({
    where: { studentId_courseId: { studentId: student.id, courseId } },
    create: { studentId: student.id, courseId },
    update: { revoked: false },
  });
  await audit(admin.email, "course.grant", student.id, { courseId });
  ref(courseId);
  revalidatePath("/admin/students");
}

export async function setEnrollmentRevoked(fd: FormData) {
  const admin = await requireAdmin();
  const revoked = str(fd, "revoked") === "1";
  const e = await db.enrollment.update({ where: { id: str(fd, "id") }, data: { revoked } });
  await audit(admin.email, revoked ? "course.revoke" : "course.restore", e.studentId, { courseId: e.courseId });
  ref(e.courseId);
  revalidatePath("/admin/students");
}

export async function setStudentDisabled(fd: FormData) {
  const admin = await requireAdmin();
  const id = str(fd, "id");
  const disable = str(fd, "disable") === "1";
  await db.student.update({ where: { id }, data: { disabledAt: disable ? new Date() : null } });
  if (disable) await db.studentSession.updateMany({ where: { studentId: id, revokedAt: null }, data: { revokedAt: new Date() } });
  await audit(admin.email, disable ? "student.disable" : "student.enable", id);
  revalidatePath("/admin/students");
}

export async function signOutStudent(fd: FormData) {
  const admin = await requireAdmin();
  const id = str(fd, "id");
  await db.studentSession.updateMany({ where: { studentId: id, revokedAt: null }, data: { revokedAt: new Date() } });
  await audit(admin.email, "student.signout_all", id);
  revalidatePath("/admin/students");
}

/* --------------------------- landing page content --------------------------- */

export type ShowcaseState = { ok?: string; error?: string } | undefined;

export async function saveShowcase(_: ShowcaseState, fd: FormData): Promise<ShowcaseState> {
  const admin = await requireAdmin();
  const { showcaseSchema, SHOWCASE_KEY } = await import("@/lib/academy/showcase");
  let json: unknown;
  try {
    json = JSON.parse(String(fd.get("json") || ""));
  } catch (e) {
    return { error: `Not valid JSON: ${(e as Error).message}` };
  }
  const p = showcaseSchema.safeParse(json);
  if (!p.success) {
    const i = p.error.issues[0];
    return { error: `${i.path.join(".")}: ${i.message}` };
  }
  await db.setting.upsert({ where: { key: SHOWCASE_KEY }, create: { key: SHOWCASE_KEY, value: p.data }, update: { value: p.data } });
  await audit(admin.email, "academy.showcase.save");
  revalidatePath("/academy");
  revalidatePath("/admin/academy");
  return { ok: "Saved. The academy page is updated." };
}

export async function uploadFounderPhoto(_: ShowcaseState, fd: FormData): Promise<ShowcaseState> {
  const admin = await requireAdmin();
  const { getShowcase, SHOWCASE_KEY } = await import("@/lib/academy/showcase");
  const file = fd.get("photo");
  if (!(file instanceof File) || !file.size) return { error: "Choose a photo" };
  if (file.size > 3_900_000) return { error: "Photo must be under 4 MB" };
  try {
    const url = await uploadPublic(file);
    const cur = await getShowcase();
    const next = { ...cur, founder: { ...cur.founder, photoUrl: url } };
    await db.setting.upsert({ where: { key: SHOWCASE_KEY }, create: { key: SHOWCASE_KEY, value: next }, update: { value: next } });
    await audit(admin.email, "academy.founder.photo");
    revalidatePath("/academy");
    revalidatePath("/admin/academy");
    return { ok: "Photo updated." };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function resetShowcase() {
  const admin = await requireAdmin();
  const { SHOWCASE_KEY } = await import("@/lib/academy/showcase");
  await db.setting.deleteMany({ where: { key: SHOWCASE_KEY } });
  await audit(admin.email, "academy.showcase.reset");
  revalidatePath("/academy");
  revalidatePath("/admin/academy");
}

const LINK_FIELDS = [
  { key: "linkedin", label: "LinkedIn", host: /(^|\.)linkedin\.com$/ },
  { key: "github", label: "GitHub", host: /(^|\.)github\.com$/ },
  { key: "instagram", label: "Instagram", host: /(^|\.)instagram\.com$/ },
  { key: "youtube", label: "YouTube", host: /(^|\.)(youtube\.com|youtu\.be)$/ },
  { key: "website", label: "Website", host: /./ },
] as const;

/** Founder profile form (name, role, bio, highlights, social links). Updates the landing page at once. */
export async function saveFounder(_: ShowcaseState, fd: FormData): Promise<ShowcaseState> {
  const admin = await requireAdmin();
  const { getShowcase, showcaseSchema, SHOWCASE_KEY } = await import("@/lib/academy/showcase");
  const links: { label: string; url: string }[] = [];
  for (const f of LINK_FIELDS) {
    const raw = str(fd, f.key);
    if (!raw) continue;
    let u: URL;
    try {
      u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    } catch {
      return { error: `${f.label}: not a valid link` };
    }
    if (u.protocol !== "https:" || !f.host.test(u.hostname.toLowerCase())) return { error: `${f.label}: use a https://${f.key === "website" ? "" : f.label.toLowerCase() + ".com/"}… link` };
    links.push({ label: f.label, url: u.toString() });
  }
  const cur = await getShowcase();
  const next = {
    ...cur,
    founder: {
      ...cur.founder,
      name: str(fd, "name") || cur.founder.name,
      role: str(fd, "role"),
      bio: str(fd, "bio"),
      highlights: str(fd, "highlights").split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 8),
      // keep extra links that have no form field (e.g. "Dwarak Explains"); edit those in the JSON panel
      links: [...links, ...cur.founder.links.filter((l) => !LINK_FIELDS.some((f) => f.label === l.label))].slice(0, 6),
    },
  };
  const p = showcaseSchema.safeParse(next);
  if (!p.success) {
    const i = p.error.issues[0];
    return { error: `${i.path.slice(1).join(".")}: ${i.message}` };
  }
  await db.setting.upsert({ where: { key: SHOWCASE_KEY }, create: { key: SHOWCASE_KEY, value: p.data }, update: { value: p.data } });
  await audit(admin.email, "academy.founder.save");
  revalidatePath("/academy");
  revalidatePath("/admin/academy");
  return { ok: "Saved. The founder section is updated." };
}

export async function removeFounderPhoto() {
  const admin = await requireAdmin();
  const { getShowcase, SHOWCASE_KEY } = await import("@/lib/academy/showcase");
  const cur = await getShowcase();
  const next = { ...cur, founder: { ...cur.founder, photoUrl: "" } };
  await db.setting.upsert({ where: { key: SHOWCASE_KEY }, create: { key: SHOWCASE_KEY, value: next }, update: { value: next } });
  await audit(admin.email, "academy.founder.photo_remove");
  revalidatePath("/academy");
  revalidatePath("/admin/academy");
}

export async function refreshLive() {
  await requireAdmin();
  const { refreshLiveStats } = await import("@/lib/academy/live");
  refreshLiveStats();
  revalidatePath("/academy");
  revalidatePath("/admin/academy");
}

/* -------------------------------- community -------------------------------- */

const refCommunity = (postId?: string) => {
  revalidatePath("/admin/community");
  revalidatePath("/academy/community");
  if (postId) revalidatePath(`/academy/community/${postId}`);
};

export async function moderatePost(fd: FormData) {
  const admin = await requireAdmin();
  const id = str(fd, "id");
  const op = str(fd, "op");
  if (op === "delete") {
    await db.communityPost.delete({ where: { id } });
  } else {
    const data =
      op === "pin" ? { pinned: true } : op === "unpin" ? { pinned: false } :
      op === "hide" ? { hidden: true } : op === "show" ? { hidden: false, reportCount: 0 } : null;
    if (!data) throw new Error("Unknown action");
    await db.communityPost.update({ where: { id }, data });
  }
  await audit(admin.email, `community.post.${op}`, id);
  refCommunity(id);
}

export async function moderateComment(fd: FormData) {
  const admin = await requireAdmin();
  const id = str(fd, "id");
  const op = str(fd, "op");
  const c = await db.communityComment.findUniqueOrThrow({ where: { id } });
  if (op === "delete") {
    await db.$transaction([
      db.communityComment.delete({ where: { id } }),
      db.communityPost.update({ where: { id: c.postId }, data: { commentCount: { decrement: 1 } } }),
    ]);
  } else {
    await db.communityComment.update({ where: { id }, data: op === "hide" ? { hidden: true } : { hidden: false, reportCount: 0 } });
  }
  await audit(admin.email, `community.comment.${op}`, id);
  refCommunity(c.postId);
}

export async function founderReply(fd: FormData) {
  const admin = await requireAdmin();
  const postId = str(fd, "postId");
  const body = str(fd, "body");
  if (body.length < 2 || body.length > 3000) throw new Error("Reply must be 2–3000 characters");
  await db.$transaction([
    db.communityComment.create({ data: { postId, byFounder: true, body } }),
    db.communityPost.update({ where: { id: postId }, data: { commentCount: { increment: 1 }, lastActivity: new Date() } }),
  ]);
  await audit(admin.email, "community.founder_reply", postId);
  refCommunity(postId);
}

export async function founderPost(fd: FormData) {
  const admin = await requireAdmin();
  const title = str(fd, "title");
  const body = str(fd, "body");
  const category = ["DOUBT", "RESULT", "GENERAL"].includes(str(fd, "category")) ? str(fd, "category") : "GENERAL";
  if (title.length < 3 || body.length < 2) throw new Error("Add a title and a message");
  const p = await db.communityPost.create({ data: { byFounder: true, category, title: title.slice(0, 140), body: body.slice(0, 5000), pinned: fd.get("pinned") === "on" } });
  await audit(admin.email, "community.founder_post", p.id);
  refCommunity(p.id);
}

export async function setCommunityBan(fd: FormData) {
  const admin = await requireAdmin();
  const id = str(fd, "studentId");
  const ban = str(fd, "ban") === "1";
  await db.student.update({ where: { id }, data: { communityBannedAt: ban ? new Date() : null } });
  await audit(admin.email, ban ? "community.ban" : "community.unban", id);
  refCommunity();
  revalidatePath("/admin/students");
}

/* ------------------------- integrations (keys from admin) ------------------------- */

export type IntegrationState = { ok?: string; error?: string } | undefined;

export async function saveIntegrations(_: IntegrationState, fd: FormData): Promise<IntegrationState> {
  const admin = await requireAdmin();
  const { SECRET_GROUPS, saveSecrets } = await import("@/lib/secrets");
  const patch: Record<string, string> = {};
  for (const f of SECRET_GROUPS.flatMap((g) => g.fields)) {
    const v = fd.get(f.name);
    if (typeof v === "string") patch[f.name] = v;
  }
  const vp = patch.VIDEO_PROVIDER?.trim().toLowerCase();
  if (vp && vp !== "-" && vp !== "bunny" && vp !== "aws") return { error: "Video provider must be bunny or aws" };
  if (vp) patch.VIDEO_PROVIDER = vp;
  const au = patch.ACADEMY_URL?.trim();
  if (au && au !== "-" && !/^https:\/\/[a-z0-9.-]+(:\d+)?\/?$/i.test(au)) return { error: "Academy address must look like https://academy.urltuneup.com" };
  const changed = Object.entries(patch).filter(([, v]) => v.trim()).map(([k]) => k);
  if (!changed.length) return { error: "Nothing to save: type a new value (or - to clear)" };
  await saveSecrets(patch);
  await audit(admin.email, "integrations.save", undefined, { fields: changed }); // names only, never values
  revalidatePath("/admin/integrations");
  return { ok: `Saved ${changed.length} field(s). Live within 30 seconds, no redeploy.` };
}

/** Quick connection tests so the owner knows a key works before launch. */
export async function testIntegration(_: IntegrationState, fd: FormData): Promise<IntegrationState> {
  await requireAdmin();
  const { loadSecrets, secret } = await import("@/lib/secrets");
  await loadSecrets(true);
  const what = str(fd, "what");
  try {
    if (what === "razorpay") {
      const auth = "Basic " + Buffer.from(`${secret("RAZORPAY_KEY_ID")}:${secret("RAZORPAY_KEY_SECRET")}`).toString("base64");
      const r = await fetch("https://api.razorpay.com/v1/orders?count=1", { headers: { Authorization: auth }, cache: "no-store" });
      if (!r.ok) return { error: `Razorpay said ${r.status}: check Key ID / secret (test vs live).` };
      return { ok: `Razorpay keys work (${secret("RAZORPAY_KEY_ID").startsWith("rzp_live") ? "LIVE" : "TEST"} mode).` };
    }
    if (what === "email") {
      const r = await fetch("https://api.resend.com/domains", { headers: { Authorization: `Bearer ${secret("RESEND_API_KEY")}` }, cache: "no-store" });
      if (!r.ok) return { error: `Resend said ${r.status}: check the API key.` };
      const d = (await r.json()) as { data?: { name: string; status: string }[] };
      return { ok: `Resend key works. Domains: ${(d.data ?? []).map((x) => `${x.name} (${x.status})`).join(", ") || "none yet, verify one"}` };
    }
    if (what === "bunny") {
      const r = await fetch(`https://video.bunnycdn.com/library/${secret("BUNNY_LIBRARY_ID")}/videos?page=1&itemsPerPage=1`, { headers: { AccessKey: secret("BUNNY_API_KEY") }, cache: "no-store" });
      if (!r.ok) return { error: `Bunny said ${r.status}: check library ID / API key.` };
      const d = (await r.json()) as { totalItems?: number };
      return { ok: `Bunny works: ${d.totalItems ?? 0} video(s) in the library.${secret("BUNNY_TOKEN_KEY") ? "" : " Add the token key too."}` };
    }
    if (what === "aws") {
      const { S3Client, HeadBucketCommand } = await import("@aws-sdk/client-s3");
      const c = new S3Client({ region: secret("COURSE_S3_REGION") || "ap-south-1", credentials: { accessKeyId: secret("COURSE_S3_ACCESS_KEY_ID"), secretAccessKey: secret("COURSE_S3_SECRET_ACCESS_KEY") } });
      await c.send(new HeadBucketCommand({ Bucket: secret("COURSE_S3_BUCKET") }));
      return { ok: "AWS bucket reachable with these keys." };
    }
    return { error: "Unknown test" };
  } catch (e) {
    return { error: `Failed: ${(e as Error).message.slice(0, 160)}` };
  }
}

/* ---------------------- Bunny: upload videos from the admin ---------------------- */

/** Creates the video in Bunny and returns a short-lived TUS upload signature (the API key never reaches the browser). */
export async function startBunnyUpload(lessonId: string) {
  await requireAdmin();
  const { loadSecrets, secret } = await import("@/lib/secrets");
  await loadSecrets(true);
  const lib = secret("BUNNY_LIBRARY_ID");
  const key = secret("BUNNY_API_KEY");
  if (!lib || !key) return { error: "Add the Bunny library ID and API key in Admin → Integrations first." };
  const lesson = await db.lesson.findUniqueOrThrow({ where: { id: lessonId }, include: { module: { include: { course: true } } } });
  const r = await fetch(`https://video.bunnycdn.com/library/${lib}/videos`, {
    method: "POST",
    headers: { AccessKey: key, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ title: `${lesson.module.course.slug} · ${lesson.module.title} · ${lesson.title}`.slice(0, 200) }),
    cache: "no-store",
  });
  if (!r.ok) return { error: `Bunny refused (${r.status}). Check the keys in Integrations.` };
  const v = (await r.json()) as { guid: string };
  const expire = Math.floor(Date.now() / 1000) + 6 * 3600;
  const { createHash } = await import("node:crypto");
  const signature = createHash("sha256").update(lib + key + expire + v.guid).digest("hex");
  return { libraryId: lib, videoId: v.guid, expire, signature };
}

export async function finishBunnyUpload(lessonId: string, videoId: string, durationSec?: number) {
  const admin = await requireAdmin();
  const l = await db.lesson.update({
    where: { id: lessonId },
    data: { bunnyVideoId: videoId, ...(durationSec ? { durationSec: Math.round(durationSec) } : {}) },
    include: { module: true },
  });
  await audit(admin.email, "course.lesson.video_upload", lessonId, { videoId });
  ref(l.module.courseId);
  return { ok: true };
}

/** Academy name, tagline and logo (header, browser tab, footer). */
export async function saveBrand(_: ShowcaseState, fd: FormData): Promise<ShowcaseState> {
  const admin = await requireAdmin();
  const { getShowcase, showcaseSchema, SHOWCASE_KEY } = await import("@/lib/academy/showcase");
  const cur = await getShowcase();
  let logoUrl = cur.brand.logoUrl;
  const logo = fd.get("logo");
  if (logo instanceof File && logo.size > 0) {
    if (!logo.type.startsWith("image/") || logo.size > 2_000_000) return { error: "Logo must be an image under 2 MB" };
    logoUrl = await uploadPublic(logo);
  }
  if (fd.get("removeLogo") === "on") logoUrl = "";
  const next = { ...cur, brand: { name: str(fd, "name") || cur.brand.name, tagline: str(fd, "tagline"), logoUrl } };
  const p = showcaseSchema.safeParse(next);
  if (!p.success) return { error: p.error.issues[0].message };
  await db.setting.upsert({ where: { key: SHOWCASE_KEY }, create: { key: SHOWCASE_KEY, value: p.data }, update: { value: p.data } });
  await audit(admin.email, "academy.brand.save");
  revalidatePath("/academy", "layout");
  revalidatePath("/admin/academy");
  return { ok: "Saved. The academy name is updated everywhere." };
}

/** Hero trailer (YouTube) and "The system" steps strip on the course sales page. */
export async function saveHeroExtras(_: ShowcaseState, fd: FormData): Promise<ShowcaseState> {
  const admin = await requireAdmin();
  const { getShowcase, showcaseSchema, SHOWCASE_KEY } = await import("@/lib/academy/showcase");
  const { youtubeId } = await import("@/lib/academy/youtube");
  const cur = await getShowcase();
  const trailerId = youtubeId(str(fd, "trailer"));
  if (trailerId === null) return { error: "That doesn't look like a YouTube link. Paste the video link or leave it empty." };
  const steps = String(fd.get("steps") ?? "").split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  if (steps.length > 10) return { error: "Use 10 steps or fewer" };
  if (steps.some((x) => x.length > 30)) return { error: "Each step must be 30 characters or less" };
  const next = { ...cur, hero: { ...cur.hero, trailerId }, steps };
  const p = showcaseSchema.safeParse(next);
  if (!p.success) return { error: p.error.issues[0].message };
  await db.setting.upsert({ where: { key: SHOWCASE_KEY }, create: { key: SHOWCASE_KEY, value: p.data }, update: { value: p.data } });
  await audit(admin.email, "academy.hero_extras.save");
  revalidatePath("/academy", "layout");
  revalidatePath("/admin/academy");
  return { ok: "Saved. The course page now shows the new trailer and steps." };
}

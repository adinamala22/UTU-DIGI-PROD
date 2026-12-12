/**
 * LOCAL DEMO ONLY: a sample course + an enrolled demo student, to click through the academy.
 *   npx tsx --env-file=.env scripts/seed-academy-demo.mts
 * Refuses to run against a non-localhost database.
 */
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

import { DEMO_STUDENT } from "./demo-student.mts";
export { DEMO_STUDENT };
const SLUG = "ai-content-studio";

if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL || "")) {
  console.log("FAIL refusing: DATABASE_URL is not localhost");
  process.exit(1);
}
const db = new PrismaClient();

const MODULES: [string, number, string[]][] = [
  ["Welcome & proof", 0, ["My story: 0 → 66K", "What you'll be able to make", "How to take this course"]],
  ["Studio setup", 0, ["PC and GPU you need", "Install Node, Python, ffmpeg", "Claude Code + skills"]],
  ["Topics that go viral", 0, ["Pick a niche", "Demand research", "The 100-point topic score"]],
  ["Scripts and hooks", 7, ["Anatomy of a 4.5M reel", "The Aagandi hook", "Script QA to 100"]],
  ["3D devotional reel (flagship)", 14, ["Tour of a finished reel", "script.js: shots synced to voice", "Render + cover + publish"]],
  ["2D long videos", 21, ["Why long videos (YPP)", "Folk-art 2D look", "Cut 5 Shorts from one video"]],
];

let product = await db.product.findUnique({ where: { slug: SLUG } });
product ??= await db.product.create({
  data: {
    slug: SLUG, title: "AI Content Studio", subtitle: "Build a faceless Telugu channel with AI: 3D reels + 2D long videos",
    price: 79900, compareAtPrice: 299900, status: "LIVE", deliveryType: "COURSE", badge: "Early bird",
    saleEndsAt: new Date(Date.now() + 5 * 86400_000), salePrice: 89900, allowedGateways: ["youpi", "razorpay"],
    features: ["5 video styles: 3D devotional, 3D explainer, 3D shorts, 2D folk, 2D photo", "Topic + hook system behind 4.5M-view reels", "Starter kit: templates, checklists, hook bank", "Publishing + analytics workflow"],
    guaranteeText: "Watch the free preview lessons before you buy.",
    description: "Learn the exact workflow behind **@dwarakdiaries** (66K+ followers in weeks).",
  },
});
let course = await db.course.findUnique({ where: { slug: SLUG } });
if (!course) {
  course = await db.course.create({ data: { productId: product.id, slug: SLUG, title: product.title, tagline: product.subtitle } });
  for (const [mi, [title, days, lessons]] of MODULES.entries()) {
    const m = await db.courseModule.create({ data: { courseId: course.id, title, sortOrder: mi, unlockAfterDays: days } });
    for (const [li, lt] of lessons.entries()) {
      await db.lesson.create({
        data: { moduleId: m.id, title: lt, sortOrder: li, durationSec: 300 + li * 120, isPreview: mi === 0 && li < 2, body: `Notes for **${lt}**. (Demo: video not uploaded yet.)` },
      });
    }
  }
}
const student = await db.student.upsert({
  where: { email: DEMO_STUDENT.email },
  create: { email: DEMO_STUDENT.email, name: "Demo Student", phone: "9876543210", passwordHash: await bcrypt.hash(DEMO_STUDENT.password, 12), emailVerifiedAt: new Date() },
  update: {},
});
await db.enrollment.upsert({
  where: { studentId_courseId: { studentId: student.id, courseId: course.id } },
  create: { studentId: student.id, courseId: course.id },
  update: { revoked: false },
});
await db.$disconnect();
if (!(await db.communityPost.count())) {
  await db.communityPost.create({ data: { byFounder: true, category: "GENERAL", pinned: true, title: "Welcome to the AI Content Studio community 🙏", body: "Introduce yourself: your channel name, your niche and your goal for the next 30 days. Post doubts under Doubts and your wins under Results." } });
  const doubt = await db.communityPost.create({ data: { studentId: student.id, category: "DOUBT", title: "Audit says FAIL on shot 3, what should I check?", body: "I followed lesson 4.2 but the audit stops at shot 3. The camera seems to be inside the temple wall.", commentCount: 1, likeCount: 2 } });
  await db.communityComment.create({ data: { postId: doubt.id, byFounder: true, body: "Move the camera target out of the wall: in script.js raise the shot's distance a little, then run the check again." } });
  await db.communityPost.create({ data: { studentId: student.id, category: "RESULT", title: "My first devotional reel crossed 120K views 🎉", body: "Week 2 of the course. 3D devotional style, posted at 7 pm. Gained 1,400 followers from one reel!", likeCount: 9 } });
}
console.log(`OK demo course /academy (${MODULES.length} modules) + enrolled demo student + community samples`);

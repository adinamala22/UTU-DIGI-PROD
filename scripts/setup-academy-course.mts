/**
 * Creates the real DDA Studio course as a DRAFT (safe to run on production, idempotent):
 * product + course + every module and lesson from scripts/academy-course-outline.json.
 * Nothing is sold until you set the product LIVE in Admin → Products.
 *   npx tsx --env-file=.env scripts/setup-academy-course.mts
 */
import fs from "node:fs";
import { PrismaClient } from "@prisma/client";

const SLUG = "dda-studio";
const db = new PrismaClient();
type Outline = { title: string; lessons: { code: string; title: string; notes: string }[] }[];
const outline: Outline = JSON.parse(fs.readFileSync(new URL("./academy-course-outline.json", import.meta.url), "utf8"));

let product = await db.product.findUnique({ where: { slug: SLUG } });
product ??= await db.product.create({
  data: {
    slug: SLUG,
    title: "DDA Studio: AI Content Studio",
    subtitle: "Build a faceless AI channel like Dwarak Diaries: 3D reels, explainers and 2D long videos",
    price: 79900, compareAtPrice: 299900, status: "DRAFT", deliveryType: "COURSE", badge: "Early bird",
    allowedGateways: ["razorpay", "youpi"],
    features: [
      "5 styles: 3D devotional, 3D explainer, realistic 3D shorts, 2D folk long videos, 2D over photos",
      "The topic + hook system behind 4.8M-view reels",
      "Starter kit: templates, checklists, hook bank, prompts",
      "Publishing, analytics and money modules",
      "Bonus: spend fewer AI tokens + render well on a low-end GPU",
      "Private student community with founder answers",
    ],
    guaranteeText: "Watch the free preview lessons before you buy.",
    description: "Learn the exact workflow behind **@dwarakdiaries**: 89K+ followers and 25M+ views in 20 days, made with AI.",
  },
});
let course = await db.course.findUnique({ where: { slug: SLUG }, include: { modules: true } });
course ??= await db.course.create({
  data: { productId: product.id, slug: SLUG, title: product.title, tagline: product.subtitle ?? "" },
  include: { modules: true },
});
let added = 0;
for (const [mi, m] of outline.entries()) {
  if (course.modules.some((x) => x.title === m.title)) continue;
  const mod = await db.courseModule.create({ data: { courseId: course.id, title: m.title, sortOrder: mi, unlockAfterDays: 0 } });
  for (const [li, l] of m.lessons.entries()) {
    await db.lesson.create({
      data: {
        moduleId: mod.id, title: `${l.code} ${l.title}`, sortOrder: li,
        isPreview: mi === 0 && li < 2,
        body: l.notes ? `**In this lesson:** ${l.notes}` : "",
      },
    });
    added++;
  }
}
console.log(`OK course "${course.title}" (${product.status}) · ${outline.length} modules · ${added} lessons added`);
await db.$disconnect();

/**
 * Creates (or updates) the AI Reels Studio product and its order-bump product as DRAFT.
 *
 *   npx tsx --env-file=.env scripts/add-ai-reels-products.ts
 *
 * Then in Admin → Products: upload the zips from products/ai-reels-studio/dist/, add images/video, set LIVE.
 * Safe to re-run: it never changes status, uploaded files, sold counts or images.
 */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const rupees = (r: number) => r * 100;

async function main() {
  const bumpData = {
    title: "Reels Freelancer Kit",
    subtitle: "Offer AI Reel creation to local businesses: packages, outreach scripts, onboarding and delivery SOP",
    description: [
      "## Turn your new Reel skills into a service",
      "",
      "Local cafés, salons, clinics and coaches need Reels and don't have time to make them. This kit gives you the full playbook to offer AI Reel creation as a service:",
      "",
      "- 3 ready packages with suggested monthly pricing",
      "- The free-sample method for landing your first clients",
      "- DM, WhatsApp, walk-in and referral scripts",
      "- 15-minute discovery call script",
      "- Client onboarding form and monthly delivery SOP",
      "- Monthly report template and plain-language agreement",
      "",
      "Results depend on your effort. Like any service business, it takes outreach and consistency.",
    ].join("\n"),
    price: rupees(999),
    compareAtPrice: rupees(2499),
    deliveryType: "FILE" as const,
    sortOrder: 11,
    features: ["Pricing packages", "Outreach scripts", "Onboarding form", "Delivery SOP"],
    bonusItems: [
      { title: "Service packages & pricing guide", value: rupees(999) },
      { title: "Outreach + discovery call scripts", value: rupees(999) },
      { title: "Onboarding form, delivery SOP & report template", value: rupees(499) },
    ],
    guaranteeText: "7-day make-it-right guarantee",
  };
  const bump = await db.product.upsert({
    where: { slug: "reels-freelancer-kit" },
    update: bumpData,
    create: { slug: "reels-freelancer-kit", status: "DRAFT", images: [], ...bumpData },
  });

  const mainData = {
    title: "AI Reels Studio",
    subtitle: "Make a scroll-stopping Reel for your business every day with AI, in 15 minutes. No camera, no editor.",
    description: [
      "## Reels bring customers. Making them shouldn't take hours.",
      "",
      "AI Reels Studio is a step-by-step system for making Reels with free AI tools and your phone: AI writes the script, AI creates the visuals, AI does the voice, and CapCut puts it together.",
      "",
      "**Built for:** cafés · bakers · salons · boutiques · coaches · clinics · real estate · creators.",
      "",
      "### What's inside (5 PDFs, 52 pages)",
      "- **The Playbook**: the 7-step Idea → Script → Visuals → Voice → Edit → Post → Learn system, plus a 30-minute first-Reel walkthrough",
      "- **Prompt Library**: 35 copy-paste prompts for ChatGPT / Claude / Gemini + 8 AI video prompt templates",
      "- **Hook Bank**: 50 hook formulas + 180 ready hooks for 12 industries",
      "- **30-Day Reel Calendar**: every day planned, with the prompt and hook to use",
      "- **Quick-Start Checklists**: pre-post checklist, 10-minute CapCut recipe, weekly review",
      "",
      "Works in English, Hinglish and regional languages. Phone only, no laptop needed. Free AI tool tiers are enough to start.",
    ].join("\n"),
    price: rupees(499),
    compareAtPrice: rupees(2999),
    deliveryType: "FILE" as const,
    sortOrder: -1,
    badge: "NEW",
    features: ["52-page system", "40+ AI prompts & templates", "230 hooks for 12 industries", "30-day Reel calendar", "Lifetime updates"],
    bonusItems: [
      { title: "AI Reels Playbook (7-step system)", value: rupees(1499) },
      { title: "AI Prompt Library: 35 prompts + 8 video templates", value: rupees(999) },
      { title: "Hook Bank: 230 hooks, 12 industries", value: rupees(799) },
      { title: "30-Day Reel Calendar + checklists", value: rupees(499) },
    ],
    guaranteeText: "7-day make-it-right guarantee",
    orderBumpProductId: bump.id,
    orderBumpPrice: rupees(199),
  };
  const main = await db.product.upsert({
    where: { slug: "ai-reels-studio" },
    update: mainData,
    create: { slug: "ai-reels-studio", status: "DRAFT", images: [], ...mainData },
  });

  console.log(`Ready (DRAFT): /products/${main.slug} with bump /products/${bump.slug}`);
  console.log("Next: Admin → Products → upload products/ai-reels-studio/dist/*.zip, add images, set LIVE.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());

# AI Reels Studio — Product Research & Meta Ads Plan

Prepared 5 Nov 2026 for shop.urltuneup.com.

---

## 1. Niche decision

**Niche:** AI video creation for Indian small businesses and creators. The product is a system for making short-form Reels with AI (scripts, AI b-roll, AI voice, CapCut editing), aimed at people who don't want to film themselves or hire an editor.

**Why this niche**

| Signal | What it shows |
|---|---|
| Fiverr's Q4 2025 Business Trends Index (cited by ChatCut): AI video creator demand +66%, faceless YouTube editor demand +59% in six months | Businesses are paying for exactly this skill |
| India has some of the lowest Meta CPMs in the world (about $1.36–$4, or ₹60–₹250 per 1,000 impressions) | Cheap reach for a visual, demo-able product |
| AI prompt packs, templates and AI courses come up again and again in 2026 lists of digital products that sell | The format (guide + prompts + templates) is proven |
| The product is demonstrated *by* its own ads: every ad is a Reel made with the system | Creative production costs almost nothing, and the ads double as proof |
| Udemy is crowded with generic "faceless AI" courses that pitch income | The gap: a practical, India-specific, business-first kit with no hype |

**Positioning:** *"Make a Reel for your business every day with AI, in 15 minutes. No camera, no editor."* This is a time-saving promise, not an income promise. That keeps the ads inside Meta's policy, which in 2025–26 has become stricter on income claims and get-rich-quick framing.

**Primary audiences (in priority order)**
1. Small business owners: cafés, bakers, salons, boutiques, coaches, clinics, real estate.
2. Aspiring creators and personal brands who are camera-shy.
3. Freelancers and students who want to offer Reel editing as a service. They're targeted by the order bump.

---

## 2. The offer stack

| Item | Role | Price | Store setup |
|---|---|---|---|
| **AI Reels Studio** (5 PDFs, 52 pages: Playbook, 40+ prompts & templates, 230 hooks, 30-day calendar, checklists) | Front-end | **₹499** (compare at ₹2,999) | FILE delivery: `AI-Reels-Studio.zip` |
| **Reels Freelancer Kit** (packages and pricing, outreach scripts, onboarding form, delivery SOP, agreement) | Order bump | **₹199** in the bump (₹999 standalone) | FILE: `Reels-Freelancer-Kit.zip` |
| **AI Agency Automation Vault** (already in the store) | Back-end, sold by email/WhatsApp 3–7 days after purchase | ₹999–₹1,999 | Existing product |

**Why ₹499:** it's an impulse price in India, and UPI makes paying it nearly frictionless. A ₹99–₹199 front-end can't absorb Indian low-ticket acquisition costs, which run roughly ₹250–₹1,450 per purchase depending on the source. The bump and the back-end are what make the numbers work.

**Guarantee:** "7-day make-it-right guarantee". Keep it consistent with the existing product.

---

## 3. Unit economics (read before spending)

Assumptions, which you should replace with real numbers after week 1:
- Front-end ₹499. Bump ₹199, taken by 30% of buyers. Average order value ≈ **₹559**.
- Gateway cost: YouPI UPI ≈ ₹0. Razorpay ≈ 2%. Use ₹5 per order as a blended figure.
- Meta charges **18% GST** on ad spend in India. You can claim this back as input tax credit if you're GST-registered. If you aren't, every ₹100 of budget costs you ₹118.
- If you're GST-registered, the ₹499 price includes about ₹76 of output GST. Your net is about ₹423.

| Scenario | Net revenue per buyer | **Break-even cost per purchase** (as shown in Ads Manager) |
|---|---|---|
| Not GST-registered, no back-end sales | ₹554 | **≈ ₹470** (₹554 ÷ 1.18) |
| GST-registered, no back-end | ≈ ₹469 | **≈ ₹469** (ad GST claimed back) |
| Plus 5% of buyers take the ₹1,999 Vault within 30 days | +₹100 | **≈ ₹555–₹570** |

**Targets**
- **Kill line:** cost per purchase above ₹600 after ₹3,000 spend on an ad set.
- **Break-even zone:** ₹400–₹470.
- **Scale zone:** at or below **₹300** per purchase, which is about 1.85× ROAS on order value.

A ₹250–₹900 cost per purchase is the typical range one Indian consultant reports. That means **profit is not guaranteed on day one.** It comes from (a) creatives that beat the average, (b) the bump and back-end, and (c) killing losers fast. The budget plan below caps your downside at about ₹15,000 before you know whether this works.

---

## 4. Tracking setup (do this before spending ₹1)

1. **Meta Pixel ID** → Admin → Settings → "Meta pixel ID". The store already fires `PageView`, `InitiateCheckout` and `Purchase`.
2. **Purchase dedupe** (fixed in this commit): the Purchase event now sends `eventID = orderId` and only fires once per order per browser. Before the fix, reopening the order link from the email fired a second Purchase, which inflated reported ROAS.
3. **Verify your domain** `urltuneup.com` in Business Settings → Brand safety → Domains. Then set **Purchase** as the top-priority event under Aggregated Event Measurement.
4. **UTMs on every ad.** The store already saves them to each order and to the CSV export:
   `utm_source=meta&utm_medium=paid&utm_campaign={{campaign.name}}&utm_content={{ad.name}}`
   Admin → Orders → CSV export is your source of truth. Compare it with Ads Manager every week.
5. **Recommended next build: the Conversions API.** Send Purchase server-side from the payment webhook, using the same `eventID`. UPI checkout sends buyers out to a UPI app and back, and some never return to the order page, so browser-only tracking undercounts. Under-reported purchases make Meta optimise badly.

---

## 5. Campaign structure

Keep it simple. Meta's 2026 delivery system does better with broad targeting and many creatives than with detailed interest stacks.

### Phase 1: Test (days 1–14) · **₹1,000–₹1,200/day** · cap **₹15,000**

**Campaign:** `ARS | Sales | Test`. Objective: Sales. Use an Advantage+ sales campaign, or a manual sales campaign with Advantage+ audience. Conversion event: **Purchase**.
- **Location:** India. Exclude regions where you don't want to serve if your support is English-only. Otherwise leave all of India.
- **Age:** 21–50. **Gender:** all. **Detailed targeting:** none, or a single "audience suggestion" of *Small business owners / Instagram / Content creation*. Let Advantage+ expand it.
- **Placements:** Advantage+ placements. Reels and Stories will take most of the spend, which is what you want.
- **Creatives:** **5 concepts × 2 hooks = 10 ads** from section 6, all in one ad set (or in the Advantage+ campaign). 9:16 video first.
- **Optimise for Purchase from day 1.** If you see fewer than 5 purchases in the first 4 days at ₹1,000/day, add a second campaign optimised for **InitiateCheckout** at ₹500/day. That gives the pixel data. Turn it off once Purchase is getting 10+ a week.

**Don't touch the campaign for 72 hours** after launch, except to kill obvious disasters: CTR below 0.5% with ₹1,000+ spent on that ad.

### Phase 2: Validate (days 15–30) · **₹1,500–₹2,500/day**

- Move the 2–3 winning ads into `ARS | Sales | Scale`. A winner is any ad at or below ₹350 per purchase with 3+ purchases.
- Every week, add **3 new ads** that are variations of the winners: new hooks, new first 3 seconds. Creative fatigue on Indian Reels inventory usually sets in within 2–3 weeks.
- Start **retargeting** at ₹300/day (see below).

### Phase 3: Scale (day 30+)

- Raise the budget **20% every 3 days** while cost per purchase stays under ₹350.
- When a raise pushes cost per purchase above ₹400 for 3 days, go back to the previous budget.
- Add **regional-language versions** of the top 2 ads (Hindi first, then Tamil and Telugu). Indian CPMs are often lower for non-English creative.
- Add a **lookalike seed**: export buyers (Admin → Orders CSV) as a custom audience and use it as an Advantage+ audience suggestion.

### Retargeting campaign (from Phase 2) · ₹300–₹500/day

`ARS | Retarget`. Audiences: site visitors in the last 14 days, plus people who watched 50%+ of any ad video. Exclude purchasers.
- Ad 1: FAQ/objection ad ("Do I need a laptop? No. Phone only.").
- Ad 2: what's inside, as a screen-scroll through the PDFs.
- Ad 3: a coupon. Create `REEL50` in Admin → Coupons for ₹50 off with a real 48-hour expiry, and link with `?coupon=REEL50`. The store applies it automatically.

### Budget summary

| Phase | Days | Daily | Total |
|---|---|---|---|
| Test | 1–14 | ₹1,000–₹1,200 | **≤ ₹15,000** (hard stop-loss) |
| Validate | 15–30 | ₹1,500–₹2,500 + ₹300 retargeting | ≈ ₹30,000–₹45,000, *only if Phase 1 hits ≤ ₹470* |
| Scale | 30+ | +20% every 3 days | Funded by profit |

Plus 18% GST on all of the above if you aren't registered.

### Decision rules

| After | If | Then |
|---|---|---|
| ₹1,000 spend on an ad | CTR (link) < 0.6% **and** hook rate < 20% | Kill the ad, write a new hook |
| ₹1,500 spend on an ad | 0 purchases and 0 checkouts | Kill |
| ₹3,000 spend on an ad | Cost per purchase > ₹600 | Kill |
| ₹15,000 total (end of Phase 1) | Blended cost per purchase > ₹550 | **Stop.** Fix the landing page or offer (price test ₹699 with a bigger bonus, or ₹399), then retest with ₹5,000 |
| Any time | Landing-page-view → checkout rate < 8% | The ads work but the page doesn't. Fix the product page before spending more |

---

## 6. Ad creatives: 5 concepts, 10 ads

Make every ad *with the product itself*: AI b-roll, AI or own voice, CapCut. It's free and on-message. 9:16, 15–30 s, captions burned in, hook on screen in frame 1.

**Policy guardrails:** no income or earnings claims ("earn ₹50k/month"), no "get rich", no before/after claims about money, no fake reviews or fake testimonials. Don't use "you" plus a personal attribute ("Are you a struggling business owner?"). Keep the promise about time and skill.

### Concept 1: "Watch me make this Reel in 15 minutes" (demo)
- **Hook A:** "This Reel was made with AI in 15 minutes. Here's how."
- **Hook B:** "No camera. No editor. One phone. Watch."
- **Script:** screen-record the speed-run: pick a hook from the Hook Bank → paste the Master Script prompt → generate 3 clips in Kling → AI voice → CapCut auto-captions → export. End on the finished Reel playing.
- **Primary text:** "Every Reel you see here was made with AI on a phone. AI Reels Studio gives you the exact prompts, 230 hooks and a 30-day plan. It works for cafés, salons, coaches, boutiques and any small business. ₹499, instant download."
- **Headline:** "Make a Reel a day with AI" · **CTA button:** Shop now

### Concept 2: "Your business, as a Reel" (industry-specific)
- **Hook A:** "Café owners: here's a Reel you can post tonight."
- **Hook B:** "Salon owners, steal this Reel idea."
- Make 4 versions (café, salon, boutique, coach). Show a finished AI Reel for that industry, then flash the matching page of the Hook Bank.
- **Primary text:** "180 ready-made hooks for 12 industries, plus prompts that write the script and the visuals for you. Make Reels for your business without hiring an editor."

### Concept 3: "3 mistakes" (value-first)
- **Hook A:** "3 reasons your Reels get no views."
- **Hook B:** "Stop starting your Reels with 'Hi guys'."
- Teach 3 real tips from the Playbook (hook in 2 seconds, one idea per Reel, captions above the bottom 20%). Then: "The full system is in AI Reels Studio."
- Usually the cheapest cost per click, and it warms the audience.

### Concept 4: "What's inside" (offer clarity, also used for retargeting)
- **Hook A:** "Here's everything you get for ₹499."
- **Hook B:** "52 pages, 40+ prompts, 230 hooks, 30 days planned."
- Scroll through each PDF with text callouts. End on the price and the 7-day guarantee.

### Concept 5: "Before / after profile" (proof, with permission)
- **Hook A:** "Same business. Same phone. 30 days apart."
- **Hook B:** "What changed when this café started posting AI Reels."
- **Only use real accounts that agreed to it, with honest numbers.** Until you have one, use your own urltuneup Instagram as the case study: post daily for 30 days with the system and film the journey. That's content for the ad *and* proof.

### Copy bank (mix with any concept)

**Primary text options**
1. "Reels bring customers. Making them takes hours. AI Reels Studio cuts it to 15 minutes, using free AI tools and your phone."
2. "Don't want to be on camera? You don't have to be. Make faceless Reels for your business with AI. The step-by-step system, prompts and 30-day plan cost ₹499."
3. "230 hooks. 40+ copy-paste prompts & templates. A 30-day Reel calendar. Everything a small business needs to post Reels every day, made with AI."

**Headlines:** "Reels in 15 minutes with AI" · "No camera. No editor." · "230 hooks + 40+ AI prompts" · "Your 30-day Reel plan".

---

## 7. Landing page (product page) checklist

The product page decides whether the ads make money. On the store's product page:

- [ ] Hero video: the Concept 1 speed-run, which reuses the ad.
- [ ] Headline: "Make a scroll-stopping Reel for your business every day, with AI, in 15 minutes."
- [ ] "Who it's for" chips: café · salon · coach · boutique · clinic · real estate · creator.
- [ ] What's inside, with a sample page image from each PDF (screenshots of `dist/*.html`).
- [ ] Bonus stack with values. This is already supported by `bonusItems`.
- [ ] 3–5 FAQs: "Do I need a laptop?" (no), "Do I have to pay for AI tools?" (free tiers work), "Is it in Hindi?" (prompts generate Hindi and Hinglish scripts), "How do I get it?" (instant download).
- [ ] Guarantee badge, then the sticky buy bar (already there on mobile).
- [ ] **Real** testimonials only. Collect them from your first 20 buyers via WhatsApp: "Send me your first Reel and I'll feature you."
- [ ] Turn **on** the Freelancer Kit order bump at ₹199.

---

## 8. Back-end (where most of the profit comes from)

1. **Day 0:** the purchase email is already sent by the store.
2. **Day 1 (WhatsApp/email):** "Made your first Reel yet? Reply with it and I'll give feedback." This builds engagement and gets you testimonials.
3. **Day 3:** a tip plus a soft mention of the Freelancer Kit, for those who didn't take the bump. Use a coupon link.
4. **Day 7:** "Want to automate your DMs and leads too?" with an offer for the **AI Agency Automation Vault** and a 48-hour coupon.
5. **Monthly:** send a "new hooks" update to buyers as a free PDF addition. It keeps refunds low and gets people coming back.

Build this as an n8n workflow triggered by FULFILLED orders. Resend is already used for email.

---

## 9. Weekly KPI sheet

| Metric | Target | Where |
|---|---|---|
| Hook rate (3-s views ÷ impressions) | ≥ 25% | Ads Manager → custom column |
| Link CTR | ≥ 1.0% | Ads Manager |
| CPM | ₹80–₹200 | Ads Manager |
| Landing page view → InitiateCheckout | ≥ 10% | Pixel events |
| Checkout → Purchase | ≥ 45% | Admin orders (PENDING vs FULFILLED) |
| Bump take rate | ≥ 25% | Admin orders (items with bump) |
| **Cost per purchase** | **≤ ₹300 to scale, ≤ ₹470 to keep** | Ads Manager vs CSV export |
| Refund/revoke rate | < 3% | Admin orders |

---

## 10. Launch checklist

- [ ] Run `npx tsx scripts/build-product-pdfs.ts products/ai-reels-studio`. This produces the zips in `products/ai-reels-studio/dist/`.
- [ ] Run `npx tsx --env-file=.env scripts/add-ai-reels-products.ts`. This creates both products as **DRAFT**.
- [ ] Admin → Products → upload `AI-Reels-Studio.zip` and `Reels-Freelancer-Kit.zip`, add the cover images and hero video, then set both to **LIVE**.
- [ ] Do a ₹1 test purchase with a 100% coupon to confirm the download link and email arrive.
- [ ] Add the Meta Pixel ID, verify the domain, and set Purchase as the priority event.
- [ ] Record 10 ads (section 6).
- [ ] Launch Phase 1 at ₹1,000/day. Review on day 4, day 7 and day 14 with the decision rules.

---

### Sources
- [Fiverr Business Trends via ChatCut, freelance video editing 2026](https://chatcut.io/blog/freelance-video-editing-platforms-2026)
- [Lebesgue, Facebook CPM by country 2026](https://lebesgue.io/facebook-ads/facebook-cpm-by-country)
- [Anil Valvi, Meta Ads Benchmarks 2026 (₹ CPM / CPA ranges)](https://anilvalvi.com/meta-ads-benchmarks-2026/)
- [Funnel House, What Meta Ads cost in India 2026](https://funnelhouse.in/meta-ads-cost-india/)
- [Win Massive Impact, 2026 low-ticket funnel playbook (policy notes)](https://winmassiveimpact.com/resources/marketing/low-ticket-sales-funnel)
- [Fibbler, Meta Ads benchmarks (e-learning CVR/CPA)](https://www.fibbler.co/blog/facebook-ads-benchmarks)
- [InkfluenceAI, best digital product niches 2026](https://www.inkfluenceai.com/blog/best-digital-product-niches-2026)
- [Kapwing, free AI video generators](https://www.kapwing.com/resources/best-free-text-to-video-generators-2/)

Benchmarks come from agency and vendor blogs and vary widely. Treat them as starting assumptions and replace them with your own account data after week 1.

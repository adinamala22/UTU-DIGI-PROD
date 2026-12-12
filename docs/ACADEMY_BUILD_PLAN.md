# URL Tune Up Academy: build plan

Goal: sell video courses from the existing UTU Store codebase at **academy.urltuneup.com**. The buyer flow is account → payment → email → "My courses" → a secure player.
The course content is in `D:\Dwarak-Diaries-Studio\academy\COURSE_PLAN.md`.

## 1. Architecture: same repo, new area
- Same Next.js app, DB, admin, payments (Razorpay + YouPI), Resend email and Vercel deploy. No second codebase.
- `src/middleware.ts`: a request for host `academy.urltuneup.com` is rewritten to the `(academy)` route group. `shop.urltuneup.com` stays the same.
- New `DeliveryType.COURSE`. A course is a Product, so pricing, coupons, order bumps, the checkout and the webhooks are all reused. On fulfilment the webhook creates an **Enrollment** instead of a download link.

## 2. New data (Prisma)
```
Student       id, email (unique), name, phone, passwordHash, emailVerifiedAt, createdAt, disabledAt
StudentSession id, studentId, tokenHash, deviceLabel, ip, userAgent, createdAt, lastSeenAt, revokedAt
Course        id, productId (unique), slug, title, coverUrl, dripMode (ALL|WEEKLY), status
Module        id, courseId, title, sortOrder, unlockAfterDays
Lesson        id, moduleId, title, sortOrder, durationSec, videoProviderId, isPreview, body (md)
Resource      id, lessonId?, courseId, title, storageKey, kind (PDF|ZIP|XLSX|PNG), stamp (bool)
Enrollment    id, studentId, courseId, orderId, startedAt, expiresAt?, revoked
LessonProgress studentId, lessonId, secondsWatched, completedAt
PlaybackLog   id, studentId, lessonId, sessionId, ip, createdAt   (piracy forensics)
EmailToken    id, studentId, kind (VERIFY|RESET|MAGIC), tokenHash, expiresAt, usedAt
```
Order gets `studentId`.

## 3. Pages
| Route | What it does |
|---|---|
| `/` (academy) | Landing page: reuses the page-builder sections (hero, proof numbers, style showcase videos, curriculum accordion, testimonials, FAQ, guarantee, sticky Buy bar) |
| `/course/[slug]` | Course sales page: curriculum, free preview lessons, price, Buy |
| `/signup`, `/login`, `/verify`, `/forgot`, `/reset` | Student auth |
| `/checkout/[slug]` | Existing checkout. It now **requires a logged-in student** (Buy → signup/login → back to checkout with the email locked) |
| `/order/[id]` | Existing status page + an "Open my courses" button |
| `/my-courses` | Enrolled courses + progress (login required) |
| `/learn/[course]/[lesson]` | Secure player, lesson list, resources, mark complete |
| `/account` | Profile, password, **active devices (log out the others)** |
| Admin `/admin/courses` | Course → modules → lessons → resources editor (drag sort, same UI kit), students, enrolments, grant/revoke, playback logs |

## 4. Buyer flow
1. Landing → **Buy course** → (not logged in) `/signup?next=/checkout/<slug>`.
2. Sign up with name, email, phone and password (min 10 chars; checked against a leaked-password list). A verify-email link is sent, but checkout is allowed before verification so no sale is lost; the course opens only after verification.
3. Checkout → Razorpay (cards/UPI/netbanking) or YouPI → webhook (the existing HMAC + replay + re-check logic).
4. On `FULFILLED`: create the Enrollment, then send **"Your course is ready"** (the existing branded Resend template, new variant): receipt, "Open my courses" button → `https://academy.urltuneup.com/my-courses`, and a support contact.
5. The link always lands on login if there is no session. **No magic auto-login link in the email**: a forwarded email can't give anyone access.

## 5. Security (account)
- bcrypt (cost 12) passwords; opaque random session token in an httpOnly, Secure, SameSite=Lax cookie; only its SHA-256 hash is stored in `StudentSession`.
- **Device limit: 2 active sessions.** A 3rd login asks the student to log out an old device. More than 3 distinct IP cities in 24 h flags the account for admin review.
- Rate limiting on login/signup/forgot (the existing `ratelimit.ts`), with lockout after 8 failures.
- Emailed tokens are single-use, hashed, and expire in 30 min.
- Every `/learn` and `/api/learn/*` request checks session + enrollment + not revoked + drip unlock **on the server**.
- Admin auth stays separate (the existing JWT); student sessions can never reach `/admin`.
- Security headers already exist; add a strict CSP for the academy, `frame-ancestors 'none'`, and allow only the video provider's iframe.

## 6. Video protection: honest answer
**No website can make screen recording 100% impossible.** Anyone can point a phone camera at a screen. What we *can* do:

| Layer | What it stops | How |
|---|---|---|
| **DRM streaming** (Widevine + FairPlay) | Download tools, IDM, browser extensions, and most screen recorders (on Chrome/Android/Safari/iOS the recording shows a **black screen**) | Host the videos on **VdoCipher** (Indian, built for course sellers, ~$100+/yr starter) instead of plain MP4/YouTube. The video is encrypted; each play needs a one-time token that our server issues only to enrolled, logged-in students |
| **Dynamic watermark** | Re-uploading or reselling by other academies, because any leak shows *who* leaked it | The student's email + phone + user ID drift across the video, semi-transparent, burned in by the DRM player (can't be removed with CSS) |
| **One-time, short-lived tokens** | Sharing the video URL | The token is valid for 1 play, for 5 min to start, and tied to the session |
| **Device + concurrent-stream limit** | Login sharing / group buys | 2 devices; only 1 lesson streaming at a time per account |
| **No download anywhere** | Saving lessons | No MP4 files; no download button; the provider's "allow download" setting is off |
| **Deterrents (cosmetic)** | Casual copying | Right-click/text-select off on the player, a DevTools-open notice, a pause when the tab is hidden. These are easy to bypass, so we don't rely on them |
| **Resource stamping** | Leaked PDFs/ZIPs | Each download is generated per buyer with their email/order ID on every PDF page and in a LICENSE file; links are signed and expire in 10 min, 5 downloads max (the existing token system) |
| **Legal** | Other academies selling your course | Terms + course license (personal, non-transferable, no resale), a copyright notice on every page, a © intro card in every video, and a takedown kit (DMCA/IT Rules 2021 notice template). The watermark gives you proof of who leaked it |
| **Monitoring** | Leaks you don't see | Admin "suspicious accounts" list: many IPs, many devices, odd hours. One-click revoke kills that student's sessions and enrollment |

**UPDATE 10 Dec (owner): budget course at ₹799–899, so VdoCipher (~₹9K+/yr) is out.** Budget stack:
| Need | Pick | Cost |
|---|---|---|
| Video | **Bunny Stream**: token-signed embed URLs, MediaCage Basic (blocks simple downloaders), domain lock. Our own moving email/phone watermark overlay | Pay-as-you-go, roughly ₹300–1,200/month for the first ~100–300 students |
| Video (₹0 option) | AWS S3 + CloudFront: HLS with AES-128 encryption; the key is served only by our API to a logged-in, enrolled student; signed cookies | ~₹0 inside AWS free limits (check the current free-plan terms on your account) |
| Hosting | Vercel. **Hobby (free) plan is for non-commercial use only; selling courses needs Pro ($20/mo)**, or move to Cloudflare Pages/Netlify free | ₹0–1,700/mo |
| Database | Supabase or Neon free tier | ₹0 |
| Email | Resend free (3,000/month, 100/day) | ₹0 |
| Payment | Razorpay (UPI/cards), ~2% per sale, no monthly fee | ~₹16–18 per ₹799 sale |
Neither video option blocks screen recording (only paid Widevine DRM does). At this price the real protection is the watermark + 2-device limit + 1 stream at a time + takedown kit.

## 7. Build steps
1. Schema + migration; `COURSE` delivery type; Student auth (signup/login/verify/reset/sessions) + tests.
2. Academy host routing + landing + course sales page (page-builder sections reused).
3. Checkout requires a student; fulfilment → Enrollment; "course purchased" email.
4. `/my-courses`, `/learn` player with VdoCipher OTP API, progress, drip, resources with stamping.
5. Admin course editor, students, enrolments, playback logs, revoke.
6. Hardening: CSP, device limits, rate limits; Playwright specs for the purchase → email → learn flow and for the unauthorised/expired/revoked cases; then the prod smoke test.
7. Deploy: add the `academy.urltuneup.com` domain in Vercel, set the DNS CNAME, set the env vars (`VDOCIPHER_API_SECRET`, etc.); you upload the videos to VdoCipher.

Estimate: 3–5 working sessions of build + test. Everything is tested locally and on a Vercel preview before production.

## 8. What the owner does (I can't)
- Create the VdoCipher account and add payment (or pick another provider).
- Add the DNS record for `academy.urltuneup.com`.
- Put real Razorpay live keys and the Resend domain in Vercel env (never in chat).
- Record and upload the videos, and write the final terms/refund policy (I'll draft them).

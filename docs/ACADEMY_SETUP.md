# Academy: go-live checklist (owner)

## ⚡ Launch day: plug and play (no redeploy, no code)
Once deployed, the academy is at **https://shop.urltuneup.com/academy**. The course **DDA Studio: AI Content Studio** (17 modules, 86 lessons, ₹799) already exists as a **DRAFT**.

1. **Admin → Integrations & keys**
   - Razorpay: Key ID, Key secret, Webhook secret → **Test razorpay**. Paste the webhook URL shown there into Razorpay → Webhooks (events `payment.captured`, `order.paid`).
   - Email (Resend): API key + From address → **Test email**.
   - Videos: `VIDEO_PROVIDER = bunny`, Bunny library ID, API key and token key → **Test bunny**. (bunny.net → Stream → new library → Security: turn on *Token authentication*, allowed domain `shop.urltuneup.com`.)
   - Optional: YouTube / Instagram keys for live stats.
2. **Admin → Settings & payments**: choose which gateways show at checkout (Razorpay).
3. **Admin → Courses → DDA Studio**: for each lesson press **Upload video** (goes straight to Bunny, keep the tab open), fix titles and notes, mark free previews, and set *Unlock after days* if you want weekly drip. Add PDFs under Resources.
4. **Admin → Academy page**: academy name/logo, your photo, LinkedIn, GitHub, bio.
5. **Admin → Products → DDA Studio**: check price, early-bird badge and sale end date, then set status **LIVE**.
6. Buy it once yourself with Razorpay **test keys**, check the email and the lesson page, then swap in the **live keys**. Done.

Optional, any time: add a DNS record `academy` → CNAME `cname.vercel-dns.com` at your domain registrar, then set *Academy address* in Integrations to `https://academy.urltuneup.com`. No redeploy needed.

Everything below is reference: AWS as the video host, and manual steps.

## 1. AWS (video host, free for the first months)
1. **S3 bucket**, region `ap-south-1` (Mumbai), e.g. `utu-academy-videos`. Keep **Block all public access = ON**.
2. Bucket → Permissions → **CORS** (the player fetches video pieces from S3):
   ```json
   [{ "AllowedOrigins": ["https://academy.urltuneup.com", "http://localhost:3000"],
      "AllowedMethods": ["GET"], "AllowedHeaders": ["*"], "MaxAgeSeconds": 3000 }]
   ```
3. **IAM user** `academy-app` with only this policy (replace the bucket name), then create an access key:
   ```json
   { "Version": "2012-10-17", "Statement": [{ "Effect": "Allow",
     "Action": ["s3:GetObject", "s3:PutObject"], "Resource": "arn:aws:s3:::utu-academy-videos/*" }] }
   ```
4. Put the key in Vercel env and your local `.env` (never in chat): `COURSE_S3_BUCKET`, `COURSE_S3_REGION`, `COURSE_S3_ACCESS_KEY_ID`, `COURSE_S3_SECRET_ACCESS_KEY`.
5. Optional, later: CloudFront in front of the bucket (cheaper delivery at scale). Set `CLOUDFRONT_*` and the app signs CloudFront URLs instead of S3 ones.
6. Set a **billing alarm** in AWS (Billing → Budgets → ₹500/month) so a busy month never surprises you.

> Don't open new AWS accounts to keep getting the free plan. AWS allows one free plan per customer and can close accounts that farm it. When the free period ends, either pay AWS (small at your size) or switch to Bunny (below).

## 2. Domain + deploy
1. Vercel → Project → Domains → add `academy.urltuneup.com`. At your DNS: `CNAME academy → cname.vercel-dns.com`.
2. Env: `ACADEMY_HOST=academy.urltuneup.com`, `ACADEMY_URL=https://academy.urltuneup.com`, `VIDEO_PROVIDER=aws`.
3. Vercel **Hobby is non-commercial**: selling needs Pro ($20/mo), or host this app on Cloudflare/Netlify instead.
4. Database: `npm run db:deploy` against production, then re-run `scripts/supabase-lockdown.sql` in Supabase so the new tables are locked too.

## 3. Create the course
1. Admin → Products → New: delivery type **🎓 Online course**, price ₹799, compare-at ₹2,999, sale end date for the early-bird countdown, allowed gateway Razorpay (UPI/cards). Set it LIVE when ready.
2. Admin → **Courses** → New course → pick that product → add modules (Unlock-after-days for weekly drip) and lessons. Mark 1–2 lessons as **Free preview**.
3. Upload each video (ffmpeg must be installed):
   ```
   npx tsx --env-file=.env scripts/course-upload-aws.mts "D:\course\M01-L01.mp4" LESSON_ID
   ```
   It encrypts the video (AES-128), uploads it to the private bucket, and stores the key encrypted in the database. It prints `OK …`.
4. Resources (PDF checklists etc.): upload them in the course editor. PDFs are stamped per buyer.
5. Admin → **Academy page**: upload your photo, then fill in name, bio, LinkedIn and GitHub. The page updates at once.

## 3b. Make the stats LIVE (do this before launch)
Until these keys are set, the page shows the admin numbers with "as of <date>". Once they're set, stats get a green **LIVE** badge, reel/video view counts update, and the growth chart adds a point every day by itself. Numbers refresh hourly (Admin → Academy page → **Refresh now** for an instant update).

**YouTube (free, 10 min):**
1. console.cloud.google.com → new project → APIs & Services → enable **YouTube Data API v3**.
2. Credentials → Create API key → restrict it to YouTube Data API v3.
3. Env: `YOUTUBE_API_KEY=…` and `YOUTUBE_CHANNEL_HANDLE=@DwarakDiaries`.

**Instagram (free, ~30 min, official Graph API):**
1. Both accounts must be **Professional (Creator or Business)** and linked to a **Facebook Page** (Instagram → Settings → Account type / Linked accounts).
2. developers.facebook.com → My Apps → Create app (type Business) → add **Instagram Graph API**.
3. Graph API Explorer → choose the app → permissions `instagram_basic`, `instagram_manage_insights`, `pages_show_list`, `pages_read_engagement` → Generate token → exchange it for a **long-lived token** (60 days) or create a System User token in Business Settings (doesn't expire).
4. Find each Instagram user ID: Explorer → `me/accounts?fields=instagram_business_account{id,username}`.
5. Env: `IG_GRAPH_TOKEN=…` and `IG_ACCOUNTS=dwarakdiaries:<id>,dwarak.explains:<id>` (the first account feeds the growth chart).
6. Admin → Academy page → Live stats should show both as **connected**.

Only the official APIs are used. The app never scrapes or logs in to Instagram. Keep the tokens in Vercel env only; never paste them in chat.

## 3c. Student community
- Lives at `/community` on the academy site (link in the header). Only verified students with an active course get in.
- Students post **Doubts / Results / General** (up to 3 screenshots), reply, like, and mark a reply as the solution.
- Admin → **Community**: reported/hidden items, doubts you haven't answered, pin/hide/delete, reply as **Founder ✓**, pinned announcements, block a student from the community (the course stays).
- Safety: one report per student per item; 3 reports hide it until you approve. Limits: 6 posts and 30 replies per hour per student.
- The tables come with `npm run db:deploy` (step 2.4); the lockdown script covers them automatically.

## 4. Switch to Bunny (backup) when you want
1. bunny.net → Stream → new library. Security: turn on **Token authentication** + allowed domain `academy.urltuneup.com`, and turn on MediaCage basic.
2. Env: `BUNNY_LIBRARY_ID`, `BUNNY_API_KEY`, `BUNNY_TOKEN_KEY`.
3. For every lesson: `npx tsx --env-file=.env scripts/course-upload-bunny.mts "<video>" LESSON_ID`
4. Set `VIDEO_PROVIDER=bunny` and redeploy. Students, payments and progress don't change.

## What protects the course (and what can't)
| Built | Effect |
|---|---|
| Login required for checkout; email locked to the account | Access is tied to one person |
| Email verification before lessons open | No throwaway emails |
| Max 2 devices; a 3rd login signs out the oldest | Sharing a login is painful |
| 1 video at a time per account (heartbeat) | Group-watching on one login stops |
| Encrypted HLS; key only for enrolled, logged-in, same-site requests; links expire in 3 h | Downloaders and copied links fail |
| Moving watermark (email + phone + ID), also in fullscreen; pauses if removed | Any re-upload shows who leaked it |
| No download / PiP / right-click; pauses when the tab is hidden | Stops casual copying |
| PDFs stamped with buyer name/email on every page | Leaked files are traceable |
| Admin → Students: flags 4+ IPs/browsers in 7 days; one-click revoke / disable / sign out | You act on leaks fast |
| Account lockout after 8 wrong passwords; rate limits on signup/login/reset | Stops password guessing |

**Not possible without paid DRM:** blocking screen-recording apps or a phone camera. That's why the watermark is the main protection.

## Not built yet (next steps if you want them)
- Terms/refund page text for the course (draft from `/terms`).
- Certificate on completion.
- Captcha on signup if bots appear.

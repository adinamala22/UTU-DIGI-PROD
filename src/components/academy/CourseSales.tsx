import Link from "next/link";
import ReactMarkdown from "react-markdown";
import {
  ArrowRight, BadgeCheck, CheckCircle2, Globe, Infinity as InfinityIcon, Lock, PlayCircle, ShieldCheck, Smartphone, Sparkles, Star, TrendingUp,
} from "lucide-react";
import { Countdown } from "@/components/store/Countdown";
import { effectivePrice, saleActive, stockLeft } from "@/lib/pricing";
import { formatINR, percentOff } from "@/lib/money";
import { fmtDuration, type SalesCourse } from "@/lib/academy/catalog";
import type { Showcase } from "@/lib/academy/showcase";
import { CountUp, Reveal } from "./Motion";
import { Github, Instagram, Linkedin, Youtube } from "./BrandIcons";
import { GrowthChart } from "./GrowthChart";
import { HeroTrailer } from "./HeroTrailer";
import { StyleShowcase } from "./StyleShowcase";

type Faq = { id: string; question: string; answer: string };
type Testimonial = { id: string; name: string; role: string | null; quote: string; rating: number; avatarUrl: string | null };

function SectionTitle({ eyebrow, title, sub }: { eyebrow: string; title: React.ReactNode; sub?: string }) {
  return (
    <div className="mx-auto max-w-3xl text-center">
      <p className="text-xs font-bold uppercase tracking-[0.25em] text-accent">{eyebrow}</p>
      <h2 className="mt-3 font-display text-3xl font-black leading-tight text-white sm:text-5xl">{title}</h2>
      {sub && <p className="mt-4 text-lg text-muted">{sub}</p>}
    </div>
  );
}

const linkIcon = (label: string) =>
  /youtube/i.test(label) ? Youtube : /linkedin/i.test(label) ? Linkedin : /github/i.test(label) ? Github : /instagram|explains/i.test(label) ? Instagram : Globe;

export function CourseSales({
  course, faqs, show, testimonials = [], liveKeys = [], fetchedAt = null,
}: { course: SalesCourse; faqs: Faq[]; show: Showcase; testimonials?: Testimonial[]; liveKeys?: number[]; fetchedAt?: string | null }) {
  const isLive = (i: number) => liveKeys.includes(i);
  const p = course.product;
  const price = effectivePrice(p);
  const sale = saleActive(p);
  const lessons = course.modules.flatMap((m) => m.lessons);
  const total = lessons.reduce((a, l) => a + l.durationSec, 0);
  const off = percentOff(price, p.compareAtPrice);
  // Real seats: stockLimit set in Admin → Products, soldCount goes up only on paid orders.
  const left = stockLeft(p);
  const soldOut = left === 0;
  const buy = `/checkout/${p.slug}`;
  const f = show.founder;
  const initials = f.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const first = show.growth.points[0];
  const last = show.growth.points[show.growth.points.length - 1];

  const priceCard = (
    <div className="card relative overflow-hidden p-6 shadow-2xl shadow-primary/20">
      <div className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-primary/30 blur-3xl" />
      {course.coverUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={course.coverUrl} alt="" className="relative mb-4 w-full rounded-xl" />
      )}
      <p data-testid="course-name" className="relative font-display text-xl font-black text-white">{course.title}</p>
      {p.badge && <span className="relative mt-2 inline-block rounded-full bg-urgency/20 px-3 py-1 text-xs font-bold uppercase tracking-wide text-urgency">{p.badge}</span>}
      <div className="relative mt-3 flex items-end gap-3">
        <span className="font-display text-5xl font-black text-white">{formatINR(price)}</span>
        {p.compareAtPrice && p.compareAtPrice > price && <span className="pb-1 text-lg text-muted line-through">{formatINR(p.compareAtPrice)}</span>}
        {off > 0 && <span className="mb-1.5 rounded bg-success/20 px-2 py-0.5 text-sm font-bold text-success">{off}% OFF</span>}
      </div>
      {left != null && p.stockLimit != null && (
        <div data-testid="seats-left" className="relative mt-4">
          <p className="text-sm font-semibold text-urgency">
            {soldOut ? "All early-bird seats are taken" : `Only ${left} of ${p.stockLimit} early-bird seats left`}
          </p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
            <div className="h-full bg-urgency" style={{ width: `${Math.min(100, Math.round(((p.stockLimit - left) / Math.max(1, p.stockLimit)) * 100))}%` }} />
          </div>
        </div>
      )}
      {sale && p.saleEndsAt && (
        <div className="relative mt-4"><p className="mb-2 text-sm font-semibold text-urgency">Early-bird price ends in</p><Countdown to={p.saleEndsAt.toISOString()} /></div>
      )}
      {soldOut
        ? <span className="btn-secondary relative mt-5 w-full cursor-not-allowed !py-4 !text-lg opacity-70">Sold out at this price</span>
        : <Link href={buy} className="btn-cta relative mt-5 w-full !py-4 !text-lg">Buy course <ArrowRight className="h-5 w-5" /></Link>}
      <ul className="relative mt-5 space-y-2.5 text-sm text-muted">
        <li className="flex gap-2"><InfinityIcon className="h-4 w-4 text-accent" /> Lifetime access + new lessons</li>
        <li className="flex gap-2"><Smartphone className="h-4 w-4 text-accent" /> Phone or laptop (2 devices)</li>
        <li className="flex gap-2"><ShieldCheck className="h-4 w-4 text-accent" /> Secure UPI / card payment</li>
        <li className="flex gap-2"><PlayCircle className="h-4 w-4 text-accent" /> {course.modules.length} modules · {lessons.length} lessons{total > 0 && ` · ${fmtDuration(total)}`}</li>
      </ul>
      {p.guaranteeText && <p className="relative mt-4 rounded-lg bg-white/5 p-3 text-sm text-muted">{p.guaranteeText}</p>}
    </div>
  );

  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden">
        <div className="grid-bg pointer-events-none absolute inset-0" />
        <div className="pointer-events-none absolute -left-40 top-0 h-[480px] w-[480px] rounded-full bg-primary/25 blur-[120px]" />
        <div className="pointer-events-none absolute -right-40 top-40 h-[420px] w-[420px] rounded-full bg-accent/20 blur-[120px]" />
        <div className="relative mx-auto grid max-w-6xl items-start gap-10 px-4 pb-16 pt-14 lg:grid-cols-[1.35fr_1fr] lg:pt-20">
          <Reveal>
            <span className="glass inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm text-white/90">
              <Sparkles className="h-4 w-4 text-accent" /> {show.hero.eyebrow}
            </span>
            <h1 className="mt-6 font-display text-4xl font-black leading-[1.05] text-white sm:text-6xl">
              {show.hero.headline} <span className="text-gradient">{show.hero.highlight}</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">{show.hero.sub}</p>
            {show.hero.trailerId && <HeroTrailer id={show.hero.trailerId} title={`${course.title} trailer`} />}
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link href={buy} className="btn-cta !px-8 !py-4 !text-lg">Join for {formatINR(price)} <ArrowRight className="h-5 w-5" /></Link>
              <a href="#results" className="btn-secondary !py-4">See the results</a>
            </div>
            <div className="mt-8 flex flex-wrap gap-3">
              {show.stats.slice(0, 3).map((s) => (
                <span key={s.label} className="glass rounded-xl px-4 py-2 text-sm">
                  <b className="text-white">{s.value.toFixed(s.decimals)}{s.suffix}</b> <span className="text-muted">{s.label}</span>
                </span>
              ))}
            </div>
          </Reveal>
          <Reveal delay={0.15} className="lg:sticky lg:top-20">{priceCard}</Reveal>
        </div>
      </section>

      {/* STATS */}
      <section id="results" className="border-y border-white/5 bg-white/[0.02]">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-px px-4 py-10 lg:grid-cols-4">
          {show.stats.map((s, i) => (
            <Reveal key={s.label} delay={i * 0.08} className="p-4 text-center">
              <p className="font-display text-4xl font-black text-white sm:text-5xl"><span className="text-gradient"><CountUp value={s.value} decimals={s.decimals} suffix={s.suffix} /></span></p>
              <p className="mt-2 flex items-center justify-center gap-2 font-semibold text-white/90">
                {s.label}
                {isLive(i) && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-success">
                    <span className="relative flex h-1.5 w-1.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" /><span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-success" /></span>
                    Live
                  </span>
                )}
              </p>
              {s.note && <p className="text-xs text-muted">{s.note}</p>}
            </Reveal>
          ))}
        </div>
        <p className="pb-6 text-center text-xs text-muted">
          {fetchedAt
            ? `Live from the official Instagram and YouTube APIs · updated ${new Date(fetchedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })} IST`
            : `Real numbers from our Instagram and YouTube pages, as of ${show.asOf}.`}
        </p>
      </section>

      {/* STYLES */}
      <section className="mx-auto max-w-6xl px-4 py-20">
        <Reveal><SectionTitle eyebrow="What you'll make" title={<>Every style we use, <span className="text-gradient">with real results</span></>} sub="These are real reels and videos from our pages. You'll learn to make each one." /></Reveal>
        {show.steps.length > 1 && (
          <Reveal delay={0.05}>
            <ol data-testid="system-steps" aria-label="The system, step by step" className="mx-auto mt-8 flex max-w-4xl flex-wrap items-center justify-center gap-2">
              {show.steps.map((step, i) => {
                const lastStep = i === show.steps.length - 1;
                return (
                  <li key={`${i}-${step}`} className="flex items-center gap-2">
                    <span className={`rounded-full px-4 py-1.5 text-sm font-semibold ${lastStep ? "bg-brand text-white shadow-lg shadow-primary/30" : "glass text-white/90"}`}>{step}</span>
                    {!lastStep && <ArrowRight aria-hidden className="h-3.5 w-3.5 text-muted" />}
                  </li>
                );
              })}
            </ol>
          </Reveal>
        )}
        <Reveal delay={0.1} className="mt-10"><StyleShowcase styles={show.styles} /></Reveal>
      </section>

      {/* GROWTH */}
      <section className="relative overflow-hidden py-20">
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-[500px] w-[800px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/10 blur-[140px]" />
        <div className="relative mx-auto max-w-6xl px-4">
          <Reveal><SectionTitle eyebrow="Follower growth" title={<span className="text-gradient">{show.growth.title}</span>} sub={first && last ? `@dwarakdiaries went from ${first.followers.toLocaleString("en-IN")} followers on ${first.date} to ${last.followers.toLocaleString("en-IN")} on ${last.date}.` : undefined} /></Reveal>
          <div className="mt-12 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
            <Reveal className="card p-6">
              <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-white"><TrendingUp className="h-4 w-4 text-success" /> Instagram followers, @dwarakdiaries</div>
              <GrowthChart points={show.growth.points} />
            </Reveal>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {show.wins.slice(0, 4).map((w, i) => (
                <Reveal key={w.title} delay={i * 0.06} className="card p-5">
                  {w.tag && <span className="text-[10px] font-bold uppercase tracking-widest text-accent">{w.tag}</span>}
                  <p className="mt-1 font-display text-3xl font-black text-white">{w.big}</p>
                  <p className="font-semibold text-white/90">{w.title}</p>
                  <p className="mt-1 text-sm text-muted">{w.detail}</p>
                </Reveal>
              ))}
            </div>
          </div>
          {show.wins.length > 4 && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {show.wins.slice(4).map((w, i) => (
                <Reveal key={w.title} delay={i * 0.06} className="card flex items-center gap-5 p-5">
                  <p className="font-display text-3xl font-black text-gradient">{w.big}</p>
                  <div><p className="font-semibold text-white">{w.title}</p><p className="text-sm text-muted">{w.detail}</p></div>
                </Reveal>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* WHAT'S INSIDE */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        {p.features.length > 0 && (
          <Reveal>
            <SectionTitle eyebrow="Inside the course" title="Everything in one system" />
            <ul className="mx-auto mt-10 grid max-w-4xl gap-4 sm:grid-cols-2">
              {p.features.map((x) => <li key={x} className="card flex gap-3 p-4 text-white/90"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />{x}</li>)}
            </ul>
          </Reveal>
        )}
        {p.description && <div className="prose prose-invert mx-auto mt-10 max-w-3xl"><ReactMarkdown>{p.description}</ReactMarkdown></div>}
      </section>

      {/* CURRICULUM */}
      <section className="mx-auto max-w-4xl px-4 py-16">
        <Reveal><SectionTitle eyebrow="Curriculum" title="What you'll learn" sub={`${course.modules.length} modules · ${lessons.length} lessons${total > 0 ? ` · ${fmtDuration(total)} of video` : ""}`} /></Reveal>
        <div className="mt-10 space-y-3">
          {course.modules.map((m, i) => (
            <Reveal key={m.id} delay={Math.min(i * 0.04, 0.3)}>
              <details className="card group p-0" open={i === 0}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5">
                  <span className="flex items-center gap-4">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand font-black text-white">{i + 1}</span>
                    <span className="font-semibold text-white">{m.title}</span>
                  </span>
                  <span className="shrink-0 text-xs text-muted">{m.lessons.length} lessons{m.unlockAfterDays > 0 ? ` · day ${m.unlockAfterDays}` : ""}</span>
                </summary>
                <ul className="border-t border-white/5 px-5 py-2">
                  {m.lessons.map((l) => (
                    <li key={l.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                      <span className="flex items-center gap-2 text-white/85">
                        {l.isPreview ? <PlayCircle className="h-4 w-4 text-accent" /> : <Lock className="h-4 w-4 text-muted" />}
                        {l.title}
                      </span>
                      <span className="flex items-center gap-3 text-muted">
                        {l.isPreview && <Link href={`/academy/learn/${course.slug}/${l.id}`} className="rounded-full bg-accent/15 px-2.5 py-0.5 text-xs font-semibold text-accent">Free preview</Link>}
                        {l.durationSec > 0 && fmtDuration(l.durationSec)}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            </Reveal>
          ))}
        </div>
      </section>

      {/* FOUNDER */}
      <section className="relative overflow-hidden py-20">
        <div className="pointer-events-none absolute -right-40 top-10 h-[420px] w-[420px] rounded-full bg-primary2/20 blur-[120px]" />
        <div className="relative mx-auto max-w-5xl px-4">
          <Reveal><SectionTitle eyebrow="Your instructor" title="Meet the founder" /></Reveal>
          <Reveal delay={0.1} className="card mt-10 grid gap-8 p-6 sm:p-10 md:grid-cols-[260px_1fr]">
            <div className="mx-auto w-full max-w-[260px]">
              <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-brand p-[3px] shadow-2xl shadow-primary/30">
                {f.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={f.photoUrl} alt={f.name} className="h-full w-full rounded-[14px] object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center rounded-[14px] bg-bg"><span className="font-display text-7xl font-black text-gradient">{initials}</span></div>
                )}
              </div>
              <div className="mt-4 flex justify-center gap-2">
                {f.links.map((l) => {
                  const Icon = linkIcon(l.label);
                  return <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="glass flex h-10 w-10 items-center justify-center rounded-full text-white hover:bg-white/10" aria-label={l.label} title={l.label}><Icon className="h-4 w-4" /></a>;
                })}
              </div>
            </div>
            <div>
              <h3 className="flex items-center gap-2 font-display text-3xl font-black text-white">{f.name} <BadgeCheck className="h-6 w-6 text-accent" /></h3>
              <p className="mt-1 font-semibold text-accent">{f.role}</p>
              <p className="mt-5 leading-relaxed text-white/80">{f.bio}</p>
              <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                {f.highlights.map((h) => <li key={h} className="flex gap-2 text-sm text-white/85"><Star className="mt-0.5 h-4 w-4 shrink-0 fill-accent text-accent" />{h}</li>)}
              </ul>
            </div>
          </Reveal>
        </div>
      </section>

      {/* TESTIMONIALS (only real ones, switched on in admin) */}
      {show.showTestimonials && testimonials.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-16">
          <Reveal><SectionTitle eyebrow="Students" title="What students say" /></Reveal>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {testimonials.map((t, i) => (
              <Reveal key={t.id} delay={i * 0.06} className="card p-6">
                <div className="flex gap-0.5">{Array.from({ length: t.rating }).map((_, j) => <Star key={j} className="h-4 w-4 fill-accent text-accent" />)}</div>
                <p className="mt-3 text-white/85">“{t.quote}”</p>
                <p className="mt-4 text-sm font-semibold text-white">{t.name}</p>
                {t.role && <p className="text-xs text-muted">{t.role}</p>}
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* FAQ */}
      {faqs.length > 0 && (
        <section className="mx-auto max-w-3xl px-4 py-16">
          <Reveal><SectionTitle eyebrow="FAQ" title="Questions" /></Reveal>
          <div className="mt-10 space-y-3">
            {faqs.map((q) => (
              <details key={q.id} className="card p-5"><summary className="cursor-pointer font-semibold text-white">{q.question}</summary><p className="mt-3 text-muted">{q.answer}</p></details>
            ))}
          </div>
        </section>
      )}

      {/* FINAL CTA */}
      <section className="mx-auto max-w-5xl px-4 pb-28 pt-8">
        <Reveal className="relative overflow-hidden rounded-3xl bg-brand p-10 text-center shadow-2xl shadow-primary/30 sm:p-14">
          <div className="grid-bg pointer-events-none absolute inset-0 opacity-40" />
          <h2 className="relative font-display text-3xl font-black text-white sm:text-5xl">Start your AI channel today</h2>
          <p className="relative mx-auto mt-4 max-w-xl text-white/85">The same system that took @dwarakdiaries past {Math.floor((last?.followers ?? 0) / 1000)}K followers.</p>
          <Link href={buy} className="relative mt-8 inline-flex items-center gap-2 rounded-xl bg-white px-8 py-4 text-lg font-black text-black transition hover:scale-[1.03]">
            Join for {formatINR(price)} <ArrowRight className="h-5 w-5" />
          </Link>
        </Reveal>
      </section>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-bg/95 p-3 backdrop-blur lg:hidden">
        <Link href={buy} className="btn-cta w-full !py-3">Buy course · {formatINR(price)}</Link>
      </div>
    </>
  );
}

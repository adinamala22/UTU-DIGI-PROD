import Link from "next/link";
import { CheckCircle2, Heart, MessageCircle, Pin } from "lucide-react";
import { db } from "@/lib/db";
import { CATEGORIES, communityMember, firstName, isCategory, timeAgo } from "@/lib/academy/community";
import { CommunityGate } from "@/components/academy/CommunityGate";
import { NewPostForm } from "@/components/academy/CommunityForms";

export const metadata = { title: "Community", robots: { index: false } };
export const dynamic = "force-dynamic";

const PAGE = 20;

export default async function CommunityPage({ searchParams }: { searchParams: Promise<{ c?: string; sort?: string; p?: string; mine?: string; ask?: string }> }) {
  const sp = await searchParams;
  const m = await communityMember();
  if (!m.ok) return <CommunityGate reason={m.reason} email={"student" in m ? m.student?.email : undefined} next="/academy/community" />;

  const cat = isCategory(sp.c) ? sp.c : undefined;
  const top = sp.sort === "top";
  const unsolved = sp.sort === "unsolved";
  const page = Math.max(1, Number(sp.p) || 1);
  const where = {
    hidden: false,
    ...(cat ? { category: cat } : {}),
    ...(unsolved ? { category: "DOUBT", solved: false } : {}),
    ...(sp.mine ? { studentId: m.student.id } : {}),
  };
  const [posts, total, myLikes, stats] = await Promise.all([
    db.communityPost.findMany({
      where,
      orderBy: top ? [{ pinned: "desc" }, { likeCount: "desc" }, { lastActivity: "desc" }] : [{ pinned: "desc" }, { lastActivity: "desc" }],
      include: { student: { select: { name: true } } },
      skip: (page - 1) * PAGE,
      take: PAGE,
    }),
    db.communityPost.count({ where }),
    db.communityLike.findMany({ where: { studentId: m.student.id }, select: { postId: true } }),
    db.communityPost.groupBy({ by: ["category"], where: { hidden: false }, _count: true }),
  ]);
  const liked = new Set(myLikes.map((l) => l.postId));
  // "Ask a doubt" from a lesson: open the form with the lesson named (title looked up here, never taken from the URL).
  const askLesson = sp.ask && sp.ask.length <= 40
    ? await db.lesson.findUnique({ where: { id: sp.ask }, select: { title: true, module: { select: { title: true } } } })
    : null;
  const askPrefill = askLesson
    ? [`Lesson: ${askLesson.module.title} → ${askLesson.title}`, "", "What I tried:", "", "What went wrong (paste the error, hide any keys):", ""].join("\n")
    : undefined;
  const count = (c: string) => stats.find((s) => s.category === c)?._count ?? 0;
  const q = (o: Record<string, string | undefined>) => {
    const u = new URLSearchParams();
    const merged = { c: cat, sort: sp.sort, mine: sp.mine, ...o };
    for (const [k, v] of Object.entries(merged)) if (v) u.set(k, v);
    const s = u.toString();
    return `/academy/community${s ? `?${s}` : ""}`;
  };
  const tab = (active: boolean) => `shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${active ? "bg-brand text-white shadow-lg shadow-primary/30" : "bg-white/5 text-muted hover:text-white"}`;

  return (
    <section className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <div>
        <h1 className="font-display text-3xl font-black text-white">Community</h1>
        <p className="mt-1 text-muted">Ask doubts, share results, help each other. The founder answers here too.</p>
      </div>

      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
        <Link href={q({ c: undefined, p: undefined })} className={tab(!cat)}>All</Link>
        {(Object.keys(CATEGORIES) as (keyof typeof CATEGORIES)[]).map((k) => (
          <Link key={k} href={q({ c: k, p: undefined })} className={tab(cat === k)}>{CATEGORIES[k].emoji} {CATEGORIES[k].label} <span className="opacity-60">{count(k)}</span></Link>
        ))}
      </div>
      <div className="flex flex-wrap gap-4 text-sm text-muted">
        <Link href={q({ sort: undefined, p: undefined })} className={!top && !unsolved ? "font-semibold text-white" : "hover:text-white"}>Latest</Link>
        <Link href={q({ sort: "top", p: undefined })} className={top ? "font-semibold text-white" : "hover:text-white"}>Top</Link>
        <Link href={q({ sort: "unsolved", c: undefined, p: undefined })} className={unsolved ? "font-semibold text-white" : "hover:text-white"}>Unanswered doubts</Link>
        <Link href={q({ mine: sp.mine ? undefined : "1", p: undefined })} className={sp.mine ? "font-semibold text-white" : "hover:text-white"}>My posts</Link>
      </div>

      <NewPostForm defaultCategory={askLesson ? "DOUBT" : (cat ?? "DOUBT")} startOpen={!!askLesson} bodyPrefill={askPrefill} />

      {posts.length === 0 ? (
        <div className="card p-8 text-center text-muted">No posts here yet. Be the first!</div>
      ) : (
        <ul className="space-y-3">
          {posts.map((p) => {
            const c = CATEGORIES[p.category as keyof typeof CATEGORIES] ?? CATEGORIES.GENERAL;
            const author = p.byFounder ? "Founder" : firstName(p.student?.name);
            return (
              <li key={p.id}>
                <Link href={`/academy/community/${p.id}`} className={`card block p-5 transition hover:-translate-y-0.5 hover:border-white/20 ${p.pinned ? "border-accent/40" : ""}`}>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {p.pinned && <span className="flex items-center gap-1 font-bold text-accent"><Pin className="h-3 w-3" /> Pinned</span>}
                    <span className="rounded-full bg-white/5 px-2 py-0.5 text-white/80">{c.emoji} {c.label}</span>
                    {p.category === "DOUBT" && p.solved && <span className="flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 font-semibold text-success"><CheckCircle2 className="h-3 w-3" /> Solved</span>}
                    <span className="text-muted">{author}{p.byFounder && " ✓"} · {timeAgo(p.createdAt)}</span>
                  </div>
                  <h2 className="mt-2 text-lg font-bold text-white">{p.title}</h2>
                  <p className="mt-1 line-clamp-2 text-sm text-muted">{p.body}</p>
                  {p.imageUrls.length > 0 && (
                    <div className="mt-3 flex gap-2">
                      {p.imageUrls.slice(0, 3).map((u) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img key={u} src={u} alt="" loading="lazy" className="h-20 w-28 rounded-lg object-cover" />
                      ))}
                    </div>
                  )}
                  <div className="mt-3 flex gap-5 text-sm text-muted">
                    <span className={`flex items-center gap-1 ${liked.has(p.id) ? "text-pink-400" : ""}`}><Heart className={`h-4 w-4 ${liked.has(p.id) ? "fill-current" : ""}`} /> {p.likeCount}</span>
                    <span className="flex items-center gap-1"><MessageCircle className="h-4 w-4" /> {p.commentCount}</span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {total > PAGE && (
        <div className="flex justify-between">
          {page > 1 ? <Link href={q({ p: String(page - 1) })} className="btn-secondary">Newer</Link> : <span />}
          {page * PAGE < total && <Link href={q({ p: String(page + 1) })} className="btn-secondary">Older</Link>}
        </div>
      )}
    </section>
  );
}

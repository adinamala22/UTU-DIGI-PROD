import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BadgeCheck, CheckCircle2, Flag, Heart, Trash2 } from "lucide-react";
import { db } from "@/lib/db";
import { CATEGORIES, communityMember, firstName, timeAgo } from "@/lib/academy/community";
import { CommunityGate } from "@/components/academy/CommunityGate";
import { CommentForm } from "@/components/academy/CommunityForms";
import { deleteOwnPost, markAnswer, report, toggleLike } from "../actions";

export const metadata = { title: "Community post", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = await communityMember();
  if (!m.ok) return <CommunityGate reason={m.reason} email={"student" in m ? m.student?.email : undefined} next={`/academy/community/${id}`} />;
  const post = await db.communityPost.findUnique({
    where: { id },
    include: {
      student: { select: { name: true } },
      comments: { where: { hidden: false }, orderBy: [{ isAnswer: "desc" }, { createdAt: "asc" }], include: { student: { select: { name: true } } } },
    },
  });
  if (!post || (post.hidden && post.studentId !== m.student.id)) notFound();
  const liked = !!(await db.communityLike.findUnique({ where: { postId_studentId: { postId: id, studentId: m.student.id } } }));
  const mine = post.studentId === m.student.id;
  const c = CATEGORIES[post.category as keyof typeof CATEGORIES] ?? CATEGORIES.GENERAL;
  const who = (founder: boolean, name?: string | null) =>
    founder ? <span className="inline-flex items-center gap-1 font-semibold text-accent">Founder <BadgeCheck className="h-3.5 w-3.5" /></span> : <span className="font-semibold text-white">{firstName(name)}</span>;

  return (
    <section className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <Link href="/academy/community" className="inline-flex items-center gap-1 text-sm text-muted hover:text-white"><ArrowLeft className="h-4 w-4" /> Community</Link>
      {post.hidden && <p className="rounded-lg bg-amber-400/10 p-3 text-sm text-amber-200">This post is hidden while the admin reviews it.</p>}
      <article className="card p-6">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-white/5 px-2 py-0.5 text-white/80">{c.emoji} {c.label}</span>
          {post.category === "DOUBT" && post.solved && <span className="flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 font-semibold text-success"><CheckCircle2 className="h-3 w-3" /> Solved</span>}
          <span className="text-muted">{who(post.byFounder, post.student?.name)} · {timeAgo(post.createdAt)}</span>
        </div>
        <h1 className="mt-3 font-display text-2xl font-black text-white">{post.title}</h1>
        <p className="mt-3 whitespace-pre-wrap break-words leading-relaxed text-white/85">{post.body}</p>
        {post.imageUrls.length > 0 && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {post.imageUrls.map((u) => (
              <a key={u} href={u} target="_blank" rel="noopener noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={u} alt="" className="w-full rounded-xl border border-white/10" />
              </a>
            ))}
          </div>
        )}
        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-white/5 pt-4">
          <form action={toggleLike}><input type="hidden" name="postId" value={post.id} />
            <button className={`btn-secondary !py-1.5 ${liked ? "!border-pink-400/40 !text-pink-300" : ""}`} aria-pressed={liked}><Heart className={`h-4 w-4 ${liked ? "fill-current" : ""}`} /> {post.likeCount}</button>
          </form>
          {mine && post.category === "DOUBT" && (
            <form action={markAnswer}><input type="hidden" name="postId" value={post.id} />
              <button className="btn-secondary !py-1.5"><CheckCircle2 className="h-4 w-4" /> {post.solved ? "Mark unsolved" : "Mark solved"}</button>
            </form>
          )}
          <div className="ml-auto flex gap-3 text-xs text-muted">
            {mine ? (
              <form action={deleteOwnPost}><input type="hidden" name="postId" value={post.id} /><button className="flex items-center gap-1 hover:text-red-300"><Trash2 className="h-3.5 w-3.5" /> Delete</button></form>
            ) : (
              <form action={report}><input type="hidden" name="postId" value={post.id} /><button className="flex items-center gap-1 hover:text-white"><Flag className="h-3.5 w-3.5" /> Report</button></form>
            )}
          </div>
        </div>
      </article>

      <h2 className="font-bold text-white">{post.comments.length} {post.comments.length === 1 ? "reply" : "replies"}</h2>
      <ul className="space-y-3">
        {post.comments.map((cm) => (
          <li key={cm.id} className={`card p-4 ${cm.isAnswer ? "border-success/40 bg-success/5" : ""} ${cm.byFounder ? "border-accent/30" : ""}`}>
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
              {who(cm.byFounder, cm.student?.name)} · {timeAgo(cm.createdAt)}
              {cm.isAnswer && <span className="flex items-center gap-1 font-semibold text-success"><CheckCircle2 className="h-3 w-3" /> Solution</span>}
            </div>
            <p className="mt-2 whitespace-pre-wrap break-words text-white/85">{cm.body}</p>
            <div className="mt-2 flex gap-4 text-xs text-muted">
              {mine && post.category === "DOUBT" && !cm.isAnswer && (
                <form action={markAnswer}><input type="hidden" name="postId" value={post.id} /><input type="hidden" name="commentId" value={cm.id} /><button className="hover:text-success">✓ This solved it</button></form>
              )}
              {cm.studentId !== m.student.id && (
                <form action={report}><input type="hidden" name="postId" value={post.id} /><input type="hidden" name="commentId" value={cm.id} /><button className="hover:text-white">Report</button></form>
              )}
            </div>
          </li>
        ))}
      </ul>
      <div className="card p-4"><CommentForm postId={post.id} /></div>
    </section>
  );
}

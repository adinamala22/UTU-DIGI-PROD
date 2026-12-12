import Link from "next/link";
import { db } from "@/lib/db";
import { PageHeader, Panel } from "@/components/admin/ui";
import { CATEGORIES, timeAgo } from "@/lib/academy/community";
import { founderPost, founderReply, moderateComment, moderatePost, setCommunityBan } from "../../academy-actions";

export const dynamic = "force-dynamic";

export default async function CommunityAdmin({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { view = "reported" } = await searchParams;
  const where =
    view === "reported" ? { OR: [{ reportCount: { gt: 0 } }, { hidden: true }] } :
    view === "unanswered" ? { category: "DOUBT", solved: false, hidden: false, comments: { none: { byFounder: true } } } : {};
  const [posts, reportedComments, counts] = await Promise.all([
    db.communityPost.findMany({
      where, orderBy: [{ reportCount: "desc" }, { lastActivity: "desc" }], take: 100,
      include: { student: { select: { id: true, name: true, email: true, communityBannedAt: true } } },
    }),
    db.communityComment.findMany({
      where: { OR: [{ reportCount: { gt: 0 } }, { hidden: true }] }, orderBy: { reportCount: "desc" }, take: 50,
      include: { student: { select: { id: true, name: true, email: true, communityBannedAt: true } }, post: { select: { id: true, title: true } } },
    }),
    Promise.all([
      db.communityPost.count({ where: { OR: [{ reportCount: { gt: 0 } }, { hidden: true }] } }),
      db.communityPost.count({ where: { category: "DOUBT", solved: false, hidden: false, comments: { none: { byFounder: true } } } }),
      db.communityPost.count(),
    ]),
  ]);
  const tabs = [
    { id: "reported", label: `Reported / hidden (${counts[0] + reportedComments.length})` },
    { id: "unanswered", label: `Doubts without your reply (${counts[1]})` },
    { id: "all", label: `All posts (${counts[2]})` },
  ];
  const btn = "rounded-lg border border-white/10 px-2.5 py-1 text-xs text-white hover:bg-white/10";
  const BanForm = ({ s }: { s: { id: string; communityBannedAt: Date | null } }) => (
    <form action={setCommunityBan}><input type="hidden" name="studentId" value={s.id} /><input type="hidden" name="ban" value={s.communityBannedAt ? "0" : "1"} />
      <button className={`${btn} ${s.communityBannedAt ? "" : "text-red-300"}`}>{s.communityBannedAt ? "Unblock student" : "Block from community"}</button>
    </form>
  );

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title="Community" description="Moderate posts, answer doubts as Founder, and pin announcements. 3 reports from different students hide an item automatically." />
      <Panel title="New announcement (posted as Founder)">
        <form action={founderPost} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
            <input name="title" placeholder="Title, e.g. New lesson: 3D explainer camera moves" className="input" required />
            <select name="category" className="input" defaultValue="GENERAL">
              {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v.emoji} {v.label}</option>)}
            </select>
          </div>
          <textarea name="body" rows={3} placeholder="Message" className="input" required />
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 text-sm text-white"><input type="checkbox" name="pinned" defaultChecked /> Pin to top</label>
            <button className="btn-primary">Post</button>
          </div>
        </form>
      </Panel>

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => <Link key={t.id} href={`/admin/community?view=${t.id}`} className={view === t.id ? "btn-primary !py-1.5" : "btn-secondary !py-1.5"}>{t.label}</Link>)}
      </div>

      <Panel title="Posts">
        {posts.length === 0 && <p className="text-sm text-muted">Nothing here. 🎉</p>}
        <ul className="divide-y divide-white/5">
          {posts.map((p) => (
            <li key={p.id} className="space-y-2 py-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                <span>{CATEGORIES[p.category as keyof typeof CATEGORIES]?.emoji} {p.category}</span>
                <span>· {p.byFounder ? "Founder" : `${p.student?.name} (${p.student?.email})`} · {timeAgo(p.createdAt)} · ❤ {p.likeCount} · 💬 {p.commentCount}</span>
                {p.pinned && <span className="font-bold text-accent">PINNED</span>}
                {p.hidden && <span className="font-bold text-amber-300">HIDDEN</span>}
                {p.reportCount > 0 && <span className="font-bold text-red-300">{p.reportCount} reports</span>}
                {p.solved && <span className="text-success">solved</span>}
              </div>
              <a href={`/academy/community/${p.id}`} target="_blank" className="block font-semibold text-white hover:underline">{p.title}</a>
              <p className="line-clamp-2 text-sm text-muted">{p.body}</p>
              <div className="flex flex-wrap gap-2">
                {(["pin", "unpin", "hide", "show", "delete"] as const)
                  .filter((op) => (op === "pin" ? !p.pinned : op === "unpin" ? p.pinned : op === "hide" ? !p.hidden : op === "show" ? p.hidden || p.reportCount > 0 : true))
                  .map((op) => (
                    <form key={op} action={moderatePost}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="op" value={op} />
                      <button className={`${btn} ${op === "delete" ? "text-red-300" : ""}`}>{op === "show" ? "Approve / unhide" : op[0].toUpperCase() + op.slice(1)}</button>
                    </form>
                  ))}
                {p.student && <BanForm s={p.student} />}
              </div>
              <form action={founderReply} className="flex gap-2">
                <input type="hidden" name="postId" value={p.id} />
                <input name="body" placeholder="Reply as Founder…" className="input flex-1 !py-1.5 text-sm" required />
                <button className="btn-secondary !py-1.5">Reply</button>
              </form>
            </li>
          ))}
        </ul>
      </Panel>

      {view === "reported" && reportedComments.length > 0 && (
        <Panel title="Reported / hidden replies">
          <ul className="divide-y divide-white/5">
            {reportedComments.map((c) => (
              <li key={c.id} className="space-y-2 py-3 text-sm">
                <p className="text-xs text-muted">{c.student?.name} ({c.student?.email}) on “{c.post.title}” · {c.reportCount} reports{c.hidden && " · HIDDEN"}</p>
                <p className="text-white/85">{c.body}</p>
                <div className="flex flex-wrap gap-2">
                  {(["show", "hide", "delete"] as const).map((op) => (
                    <form key={op} action={moderateComment}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="op" value={op} />
                      <button className={`${btn} ${op === "delete" ? "text-red-300" : ""}`}>{op === "show" ? "Approve / unhide" : op[0].toUpperCase() + op.slice(1)}</button>
                    </form>
                  ))}
                  {c.student && <BanForm s={c.student} />}
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}

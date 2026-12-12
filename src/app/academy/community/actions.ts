"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/ratelimit";
import { uploadPublic } from "@/lib/storage";
import { communityMember, isCategory } from "@/lib/academy/community";

export type CState = { error?: string; ok?: string; values?: Record<string, string> } | undefined;

const MAX_IMAGES = 3;
const MAX_IMAGE_BYTES = 3_500_000; // all images together (server action cap is 4 MB)

async function member() {
  const m = await communityMember();
  if (!m.ok) throw new Error(m.reason === "banned" ? "You can't post in the community." : "Only enrolled students can use the community.");
  return m.student;
}

const postSchema = z.object({
  category: z.string().refine(isCategory, "Pick a category"),
  title: z.string().trim().min(5, "Title is too short").max(140),
  body: z.string().trim().min(10, "Write a little more detail").max(5000),
});

export async function createPost(_: CState, fd: FormData): Promise<CState> {
  const values = { category: String(fd.get("category") ?? ""), title: String(fd.get("title") ?? ""), body: String(fd.get("body") ?? "") };
  let student;
  try { student = await member(); } catch (e) { return { error: (e as Error).message, values }; }
  if (!rateLimit(`cpost:${student.id}`, 6, 60 * 60_000)) return { error: "You're posting a lot. Try again in an hour.", values };
  const p = postSchema.safeParse(values);
  if (!p.success) return { error: p.error.issues[0].message, values };
  const files = fd.getAll("images").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length > MAX_IMAGES) return { error: `Max ${MAX_IMAGES} images`, values };
  const imageUrls: string[] = [];
  for (const f of files) {
    if (!f.type.startsWith("image/")) return { error: "Only images can be attached", values };
    if (files.reduce((n, x) => n + x.size, 0) > MAX_IMAGE_BYTES) return { error: "Images are too big together (3.5 MB max)", values };
    imageUrls.push(await uploadPublic(f));
  }
  const post = await db.communityPost.create({ data: { studentId: student.id, ...p.data, imageUrls } });
  revalidatePath("/academy/community");
  redirect(`/academy/community/${post.id}`);
}

export async function addComment(_: CState, fd: FormData): Promise<CState> {
  let student;
  try { student = await member(); } catch (e) { return { error: (e as Error).message }; }
  const postId = String(fd.get("postId") ?? "");
  const body = String(fd.get("body") ?? "").trim();
  if (body.length < 2) return { error: "Write a reply first", values: { body } };
  if (body.length > 3000) return { error: "Reply is too long (3000 characters max)", values: { body } };
  if (!rateLimit(`ccom:${student.id}`, 30, 60 * 60_000)) return { error: "Too many replies. Try again later.", values: { body } };
  const post = await db.communityPost.findUnique({ where: { id: postId } });
  if (!post || post.hidden) return { error: "This post is no longer available" };
  await db.$transaction([
    db.communityComment.create({ data: { postId, studentId: student.id, body } }),
    db.communityPost.update({ where: { id: postId }, data: { commentCount: { increment: 1 }, lastActivity: new Date() } }),
  ]);
  revalidatePath(`/academy/community/${postId}`);
  revalidatePath("/academy/community");
  return { ok: "Posted" };
}

export async function toggleLike(fd: FormData) {
  const student = await member();
  const postId = String(fd.get("postId") ?? "");
  const key = { postId_studentId: { postId, studentId: student.id } };
  const had = await db.communityLike.findUnique({ where: key });
  if (had) {
    await db.$transaction([db.communityLike.delete({ where: key }), db.communityPost.update({ where: { id: postId }, data: { likeCount: { decrement: 1 } } })]);
  } else {
    await db.$transaction([db.communityLike.create({ data: { postId, studentId: student.id } }), db.communityPost.update({ where: { id: postId }, data: { likeCount: { increment: 1 } } })]);
  }
  revalidatePath(`/academy/community/${postId}`);
  revalidatePath("/academy/community");
}

/** Post author marks a doubt solved, optionally picking the reply that solved it. */
export async function markAnswer(fd: FormData) {
  const student = await member();
  const postId = String(fd.get("postId") ?? "");
  const commentId = String(fd.get("commentId") ?? "");
  const post = await db.communityPost.findUnique({ where: { id: postId } });
  if (!post || post.studentId !== student.id) throw new Error("Only the person who asked can mark it solved");
  await db.$transaction([
    db.communityComment.updateMany({ where: { postId }, data: { isAnswer: false } }),
    ...(commentId ? [db.communityComment.updateMany({ where: { id: commentId, postId }, data: { isAnswer: true } })] : []),
    db.communityPost.update({ where: { id: postId }, data: { solved: !!commentId || !post.solved } }),
  ]);
  revalidatePath(`/academy/community/${postId}`);
  revalidatePath("/academy/community");
}

export async function deleteOwnPost(fd: FormData) {
  const student = await member();
  const postId = String(fd.get("postId") ?? "");
  await db.communityPost.deleteMany({ where: { id: postId, studentId: student.id } });
  revalidatePath("/academy/community");
  redirect("/academy/community");
}

/** Anyone in the community can report; 3 reports hide it until the admin reviews. */
export async function report(fd: FormData) {
  const student = await member();
  if (!rateLimit(`creport:${student.id}`, 10, 60 * 60_000)) return;
  const postId = String(fd.get("postId") ?? "");
  const commentId = String(fd.get("commentId") ?? "");
  const targetKey = commentId ? `c:${commentId}` : `p:${postId}`;
  const fresh = await db.communityReport.create({ data: { studentId: student.id, targetKey } }).then(() => true, () => false);
  if (!fresh) return; // one report per student per item
  if (commentId) {
    const c = await db.communityComment.update({ where: { id: commentId }, data: { reportCount: { increment: 1 } } });
    if (c.reportCount >= 3) await db.communityComment.update({ where: { id: c.id }, data: { hidden: true } });
  } else {
    const p = await db.communityPost.update({ where: { id: postId }, data: { reportCount: { increment: 1 } } });
    if (p.reportCount >= 3) await db.communityPost.update({ where: { id: p.id }, data: { hidden: true } });
  }
  revalidatePath(`/academy/community/${postId}`);
  revalidatePath("/academy/community");
}

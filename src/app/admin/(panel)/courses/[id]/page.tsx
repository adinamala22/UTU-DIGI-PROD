import { VideoUpload } from "./VideoUpload";
import { loadSecrets } from "@/lib/secrets";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { PageHeader, Panel } from "@/components/admin/ui";
import { videoProvider } from "@/lib/academy/video";
import {
  addLesson, addModule, addResource, deleteLesson, deleteModule, deleteResource, grantCourse, saveCourse, saveLesson, saveModule, setEnrollmentRevoked,
} from "../../../academy-actions";

export default async function CourseEditor({ params }: { params: Promise<{ id: string }> }) {
  await loadSecrets();
  const { id } = await params;
  const course = await db.course.findUnique({
    where: { id },
    include: {
      product: true,
      modules: { orderBy: { sortOrder: "asc" }, include: { lessons: { orderBy: { sortOrder: "asc" } } } },
      resources: { include: { lesson: { select: { title: true } } } },
      enrollments: { include: { student: true }, orderBy: { createdAt: "desc" }, take: 200 },
    },
  });
  if (!course) notFound();
  const provider = videoProvider();
  const allLessons = course.modules.flatMap((m) => m.lessons);
  return (
    <div className="max-w-5xl space-y-6">
      <PageHeader title={course.title} description={`Video host now: ${provider.toUpperCase()} (Admin → Integrations). Upload video = Bunny. Product: ${course.product.title} · ${course.product.status}`} />

      <Panel title="Course details">
        <form action={saveCourse} className="grid gap-3 sm:grid-cols-2">
          <input type="hidden" name="id" value={course.id} />
          <label><span className="label">Title</span><input name="title" defaultValue={course.title} className="input" /></label>
          <label><span className="label">Cover image URL</span><input name="coverUrl" defaultValue={course.coverUrl ?? ""} className="input" /></label>
          <label className="sm:col-span-2"><span className="label">Tagline</span><input name="tagline" defaultValue={course.tagline ?? ""} className="input" /></label>
          <div><button className="btn-primary">Save</button></div>
        </form>
      </Panel>

      <Panel title="How to upload a lesson video">
        <div className="space-y-2 text-sm text-muted">
          <p>Create the lesson below, copy its ID, then on your PC (inside the repo, ffmpeg installed):</p>
          <pre className="overflow-x-auto rounded-lg bg-black/50 p-3 text-xs text-white">npx tsx --env-file=.env scripts/course-upload-aws.mts &quot;D:\course\M05-L03.mp4&quot; LESSON_ID</pre>
          <p>Backup host (Bunny), same lesson: <code className="text-white">scripts/course-upload-bunny.mts</code>. Upload every lesson there, then set <code className="text-white">VIDEO_PROVIDER=bunny</code> to switch.</p>
        </div>
      </Panel>

      {course.modules.map((m, mi) => (
        <Panel key={m.id} title={`Module ${mi + 1}`}>
          <form action={saveModule} className="mb-4 grid gap-3 sm:grid-cols-[1fr_100px_140px_auto]">
            <input type="hidden" name="id" value={m.id} />
            <label><span className="label">Title</span><input name="title" defaultValue={m.title} className="input" /></label>
            <label><span className="label">Order</span><input name="sortOrder" type="number" defaultValue={m.sortOrder} className="input" /></label>
            <label><span className="label">Unlock after days</span><input name="unlockAfterDays" type="number" defaultValue={m.unlockAfterDays} className="input" /></label>
            <div className="flex items-end gap-2"><button className="btn-secondary">Save</button></div>
          </form>
          <div className="space-y-3">
            {m.lessons.map((l) => (
              <details key={l.id} className="rounded-lg border border-white/10 p-3">
                <summary className="cursor-pointer text-sm text-white">
                  {l.sortOrder}. {l.title} {l.isPreview && <span className="text-accent">· preview</span>}
                  <span className="ml-2 text-xs text-muted">
                    AWS {l.awsPrefix ? "✅" : "—"} · Bunny {l.bunnyVideoId ? "✅" : "—"} · id {l.id}
                  </span>
                </summary>
                <div className="mt-3"><VideoUpload lessonId={l.id} hasVideo={!!l.bunnyVideoId} /></div>
                <form action={saveLesson} className="mt-3 grid gap-3 sm:grid-cols-2">
                  <input type="hidden" name="id" value={l.id} />
                  <label><span className="label">Title</span><input name="title" defaultValue={l.title} className="input" /></label>
                  <div className="grid grid-cols-2 gap-3">
                    <label><span className="label">Order</span><input name="sortOrder" type="number" defaultValue={l.sortOrder} className="input" /></label>
                    <label><span className="label">Minutes</span><input name="durationMin" type="number" defaultValue={Math.round(l.durationSec / 60)} className="input" /></label>
                  </div>
                  <label><span className="label">Bunny video ID (backup)</span><input name="bunnyVideoId" defaultValue={l.bunnyVideoId ?? ""} className="input" /></label>
                  <label className="flex items-center gap-2 pt-6 text-sm text-white"><input type="checkbox" name="isPreview" defaultChecked={l.isPreview} /> Free preview (anyone can watch)</label>
                  <label className="sm:col-span-2"><span className="label">Notes under the video (markdown)</span><textarea name="body" defaultValue={l.body} rows={4} className="input" /></label>
                  <div><button className="btn-primary">Save lesson</button></div>
                </form>
                <form action={deleteLesson} className="mt-2"><input type="hidden" name="id" value={l.id} /><button className="text-xs text-red-300 underline">Delete lesson</button></form>
              </details>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <form action={addLesson} className="flex gap-2">
              <input type="hidden" name="moduleId" value={m.id} />
              <input name="title" placeholder="New lesson title" className="input" />
              <button className="btn-secondary shrink-0">Add lesson</button>
            </form>
            <form action={deleteModule}><input type="hidden" name="id" value={m.id} /><button className="text-xs text-red-300 underline">Delete module (and its lessons)</button></form>
          </div>
        </Panel>
      ))}

      <Panel title="Add module">
        <form action={addModule} className="flex flex-wrap gap-2">
          <input type="hidden" name="courseId" value={course.id} />
          <input name="title" placeholder="Module title" className="input flex-1" />
          <input name="unlockAfterDays" type="number" placeholder="Unlock day (0)" className="input w-36" />
          <button className="btn-primary">Add module</button>
        </form>
      </Panel>

      <Panel title="Resources (PDFs get the buyer's name/email stamped on every page)">
        <ul className="mb-4 divide-y divide-white/5 text-sm">
          {course.resources.map((r) => (
            <li key={r.id} className="flex items-center justify-between py-2">
              <span className="text-white">{r.title} <span className="text-xs text-muted">· {r.fileName}{r.lesson ? ` · ${r.lesson.title}` : " · whole course"}</span></span>
              <form action={deleteResource}><input type="hidden" name="id" value={r.id} /><button className="text-xs text-red-300 underline">Remove</button></form>
            </li>
          ))}
        </ul>
        <form action={addResource} className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
          <input type="hidden" name="courseId" value={course.id} />
          <input name="title" placeholder="Title" className="input" />
          <select name="lessonId" className="input"><option value="">Whole course</option>{allLessons.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}</select>
          <input type="file" name="file" className="input" required />
          <button className="btn-primary">Upload</button>
        </form>
      </Panel>

      <Panel title={`Students (${course.enrollments.length})`}>
        <form action={grantCourse} className="mb-4 flex gap-2">
          <input type="hidden" name="courseId" value={course.id} />
          <input name="email" type="email" placeholder="student@email.com (must have an account)" className="input flex-1" required />
          <button className="btn-secondary shrink-0">Give free access</button>
        </form>
        <ul className="divide-y divide-white/5 text-sm">
          {course.enrollments.map((e) => (
            <li key={e.id} className="flex items-center justify-between py-2">
              <span className={e.revoked ? "text-muted line-through" : "text-white"}>{e.student.name} · {e.student.email} <span className="text-xs text-muted">{e.createdAt.toLocaleDateString("en-IN")}{e.orderId ? "" : " · granted"}</span></span>
              <form action={setEnrollmentRevoked}>
                <input type="hidden" name="id" value={e.id} /><input type="hidden" name="revoked" value={e.revoked ? "0" : "1"} />
                <button className={e.revoked ? "btn-secondary !py-1" : "btn-danger !py-1"}>{e.revoked ? "Restore" : "Revoke"}</button>
              </form>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}

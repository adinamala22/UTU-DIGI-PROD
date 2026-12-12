import Link from "next/link";
import { db } from "@/lib/db";
import { PageHeader, Panel } from "@/components/admin/ui";
import { createCourse } from "../../academy-actions";

export default async function CoursesPage() {
  const [courses, products] = await Promise.all([
    db.course.findMany({ include: { product: true, _count: { select: { enrollments: true, modules: true } } }, orderBy: { createdAt: "desc" } }),
    db.product.findMany({ where: { deliveryType: "COURSE", course: null }, orderBy: { createdAt: "desc" } }),
  ]);
  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title="Courses" description="Academy courses. Price, coupons and the checkout come from the linked product." />
      <Panel title="Your courses">
        {courses.length === 0 && <p className="text-sm text-muted">No courses yet.</p>}
        <ul className="divide-y divide-white/5">
          {courses.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-4 py-3">
              <div>
                <Link href={`/admin/courses/${c.id}`} className="font-semibold text-white hover:underline">{c.title}</Link>
                <p className="text-xs text-muted">/academy/course/{c.slug} · {c.product.status} · {c._count.modules} modules · {c._count.enrollments} students</p>
              </div>
              <Link href={`/admin/courses/${c.id}`} className="btn-secondary !py-1.5">Edit</Link>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel title="New course">
        {products.length === 0 ? (
          <p className="text-sm text-muted">First create a product in <Link className="underline" href="/admin/products/new">Products</Link> with delivery type <b>Online course</b> (that sets the price and checkout). Then link it here.</p>
        ) : (
          <form action={createCourse} className="flex flex-wrap items-end gap-3">
            <label className="flex-1"><span className="label">Course product</span>
              <select name="productId" className="input">{products.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select>
            </label>
            <button className="btn-primary">Create course</button>
          </form>
        )}
      </Panel>
    </div>
  );
}

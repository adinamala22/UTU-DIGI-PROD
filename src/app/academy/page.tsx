import Link from "next/link";
import { db } from "@/lib/db";
import { liveCourses } from "@/lib/academy/catalog";
import { CourseSales } from "@/components/academy/CourseSales";
import { getLandingShowcase } from "@/lib/academy/landing";
import { formatINR } from "@/lib/money";
import { effectivePrice } from "@/lib/pricing";

export default async function AcademyHome() {
  const courses = await liveCourses();
  if (courses.length === 1) {
    const [faqs, landing, testimonials] = await Promise.all([
      db.faq.findMany({ where: { enabled: true }, orderBy: { sortOrder: "asc" } }),
      getLandingShowcase(),
      db.testimonial.findMany({ where: { enabled: true }, orderBy: { sortOrder: "asc" } }),
    ]);
    return <CourseSales course={courses[0]} faqs={faqs} show={landing.show} liveKeys={landing.liveKeys} fetchedAt={landing.fetchedAt} testimonials={testimonials} />;
  }
  return (
    <section className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="font-display text-4xl font-black text-white">Courses</h1>
      {courses.length === 0 && <p className="mt-4 text-muted">New courses are coming soon.</p>}
      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {courses.map((c) => (
          <Link key={c.id} href={`/academy/course/${c.slug}`} className="card overflow-hidden p-0 transition hover:-translate-y-1">
            {c.coverUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={c.coverUrl} alt="" className="aspect-video w-full object-cover" />
            )}
            <div className="p-5">
              <h2 className="font-bold text-white">{c.title}</h2>
              {c.tagline && <p className="mt-1 text-sm text-muted">{c.tagline}</p>}
              <p className="mt-3 font-black text-white">{formatINR(effectivePrice(c.product))}</p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

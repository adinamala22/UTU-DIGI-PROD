import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { liveCourses } from "@/lib/academy/catalog";
import { CourseSales } from "@/components/academy/CourseSales";
import { getLandingShowcase } from "@/lib/academy/landing";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = await db.course.findUnique({ where: { slug } });
  return { title: c?.title ?? "Course", description: c?.tagline ?? undefined };
}

export default async function CoursePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const course = (await liveCourses()).find((c) => c.slug === slug);
  if (!course) notFound();
  const [faqs, landing, testimonials] = await Promise.all([
    db.faq.findMany({ where: { enabled: true }, orderBy: { sortOrder: "asc" } }),
    getLandingShowcase(),
    db.testimonial.findMany({ where: { enabled: true }, orderBy: { sortOrder: "asc" } }),
  ]);
  return <CourseSales course={course} faqs={faqs} show={landing.show} liveKeys={landing.liveKeys} fetchedAt={landing.fetchedAt} testimonials={testimonials} />;
}

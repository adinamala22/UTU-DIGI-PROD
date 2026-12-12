import "server-only";
import { db } from "../db";

export const liveCourses = () =>
  db.course.findMany({
    where: { product: { status: "LIVE" } },
    orderBy: { product: { sortOrder: "asc" } },
    include: {
      product: true,
      modules: { orderBy: { sortOrder: "asc" }, include: { lessons: { orderBy: { sortOrder: "asc" }, select: { id: true, title: true, durationSec: true, isPreview: true } } } },
    },
  });

export type SalesCourse = Awaited<ReturnType<typeof liveCourses>>[number];

export const fmtDuration = (sec: number) => {
  const h = Math.floor(sec / 3600);
  const m = Math.round((sec % 3600) / 60);
  return h ? `${h}h ${m}m` : `${m} min`;
};

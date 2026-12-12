/**
 * Backup host: upload a lesson video to Bunny Stream and link it to the lesson.
 *   npx tsx --env-file=.env scripts/course-upload-bunny.mts <video.mp4> <lessonId>
 * Needs BUNNY_LIBRARY_ID and BUNNY_API_KEY (library API key, not the account key).
 * To switch the whole academy to Bunny later: upload every lesson with this, then set VIDEO_PROVIDER=bunny.
 */
import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

const [video, lessonId] = process.argv.slice(2);
const lib = process.env.BUNNY_LIBRARY_ID;
const apiKey = process.env.BUNNY_API_KEY;
if (!video || !lessonId || !lib || !apiKey) {
  console.log("FAIL usage: course-upload-bunny.mts <video.mp4> <lessonId> (and set BUNNY_LIBRARY_ID, BUNNY_API_KEY)");
  process.exit(1);
}
const db = new PrismaClient();
const lesson = await db.lesson.findUnique({ where: { id: lessonId } });
if (!lesson) { console.log("FAIL lesson not found"); process.exit(1); }

const base = `https://video.bunnycdn.com/library/${lib}/videos`;
const created = await fetch(base, {
  method: "POST",
  headers: { AccessKey: apiKey, "Content-Type": "application/json" },
  body: JSON.stringify({ title: `${lesson.title} (${lessonId})` }),
});
if (!created.ok) { console.log(`FAIL create ${created.status} ${await created.text()}`); process.exit(1); }
const { guid } = (await created.json()) as { guid: string };
const up = await fetch(`${base}/${guid}`, {
  method: "PUT",
  headers: { AccessKey: apiKey, "Content-Type": "application/octet-stream" },
  body: readFileSync(video),
});
if (!up.ok) { console.log(`FAIL upload ${up.status} ${await up.text()}`); process.exit(1); }
await db.lesson.update({ where: { id: lessonId }, data: { bunnyVideoId: guid } });
await db.$disconnect();
console.log(`OK ${path.basename(video)} (${(statSync(video).size / 1e6).toFixed(0)} MB) -> Bunny video ${guid}; it encodes in a few minutes`);

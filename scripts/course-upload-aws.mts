/**
 * Encrypt a lesson video as HLS (AES-128) and upload it to the PRIVATE course bucket.
 *   npx tsx --env-file=.env scripts/course-upload-aws.mts <video.mp4> <lessonId>
 * Needs ffmpeg on PATH and COURSE_S3_* env vars. The key is stored encrypted in the DB, never in S3.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { PrismaClient } from "@prisma/client";
import { sealSecret } from "../src/lib/academy/crypto.ts";

const [video, lessonId] = process.argv.slice(2);
if (!video || !lessonId) {
  console.log("FAIL usage: course-upload-aws.mts <video.mp4> <lessonId>");
  process.exit(1);
}
for (const k of ["COURSE_S3_BUCKET", "COURSE_S3_ACCESS_KEY_ID", "COURSE_S3_SECRET_ACCESS_KEY"]) {
  if (!process.env[k]) { console.log(`FAIL ${k} not set`); process.exit(1); }
}

const db = new PrismaClient();
const lesson = await db.lesson.findUnique({ where: { id: lessonId } });
if (!lesson) { console.log("FAIL lesson not found"); process.exit(1); }

const work = mkdtempSync(path.join(tmpdir(), "hls-"));
const key = crypto.randomBytes(16);
const iv = crypto.randomBytes(16).toString("hex");
writeFileSync(path.join(work, "enc.key"), key);
// line 1: URI written into the playlist (rewritten at play time), line 2: local key file, line 3: IV
writeFileSync(path.join(work, "enc.keyinfo"), `key\n${path.join(work, "enc.key")}\n${iv}\n`);
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", video,
  "-vf", "scale=-2:'min(1080,ih)'", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "medium", "-crf", "23", "-profile:v", "high",
  "-c:a", "aac", "-b:a", "128k", "-ac", "2",
  "-hls_time", "6", "-hls_playlist_type", "vod", "-hls_key_info_file", path.join(work, "enc.keyinfo"),
  "-hls_segment_filename", path.join(work, "seg_%04d.ts"), path.join(work, "index.m3u8"),
], { stdio: "inherit" });

const prefix = `courses/${lessonId}/${Date.now()}`;
const s3 = new S3Client({
  region: process.env.COURSE_S3_REGION || "ap-south-1",
  credentials: { accessKeyId: process.env.COURSE_S3_ACCESS_KEY_ID!, secretAccessKey: process.env.COURSE_S3_SECRET_ACCESS_KEY! },
});
const files = readdirSync(work).filter((f) => f.endsWith(".ts") || f.endsWith(".m3u8"));
for (const f of files) {
  await s3.send(new PutObjectCommand({
    Bucket: process.env.COURSE_S3_BUCKET, Key: `${prefix}/${f}`, Body: readFileSync(path.join(work, f)),
    ContentType: f.endsWith(".m3u8") ? "application/vnd.apple.mpegurl" : "video/mp2t",
  }));
}
const dur = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", video]).toString().trim()) || 0;
await db.lesson.update({ where: { id: lessonId }, data: { awsPrefix: prefix, hlsKeyEnc: sealSecret(key), durationSec: Math.round(dur) } });
rmSync(work, { recursive: true, force: true });
await db.$disconnect();
console.log(`OK uploaded ${files.length} files to s3://${process.env.COURSE_S3_BUCKET}/${prefix} (${Math.round(dur)} s)`);

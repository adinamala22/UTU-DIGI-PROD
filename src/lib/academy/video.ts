import "server-only";
import { secret } from "@/lib/secrets";
import crypto from "node:crypto";
import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getSignedUrl as cfSign } from "@aws-sdk/cloudfront-signer";

/**
 * Video hosting is pluggable. Set VIDEO_PROVIDER:
 *   "aws"   (default) encrypted HLS (AES-128) in a PRIVATE S3 bucket, optionally behind CloudFront.
 *           The decryption key is only served by /api/learn/key/:id to an enrolled, logged-in student.
 *   "bunny" Bunny Stream embed with token authentication (signed, expiring URL).
 * A lesson can hold both awsPrefix and bunnyVideoId, so switching is one env change.
 */
export type VideoProvider = "aws" | "bunny";
export const videoProvider = (): VideoProvider => (secret("VIDEO_PROVIDER") === "bunny" ? "bunny" : "aws");

export type Playback = { kind: "hls"; src: string } | { kind: "iframe"; src: string } | { kind: "none"; reason: string };

type LessonVideo = { id: string; awsPrefix: string | null; hlsKeyEnc: string | null; bunnyVideoId: string | null };

const SEGMENT_TTL_SEC = 3 * 3600; // long enough to finish a lesson, short enough that copied links die

export function playbackFor(lesson: LessonVideo): Playback {
  if (videoProvider() === "bunny") {
    if (!lesson.bunnyVideoId) return { kind: "none", reason: "Video not uploaded to Bunny yet" };
    return { kind: "iframe", src: bunnyEmbedUrl(lesson.bunnyVideoId) };
  }
  if (!lesson.awsPrefix || !lesson.hlsKeyEnc) return { kind: "none", reason: "Video not uploaded yet" };
  return { kind: "hls", src: `/api/learn/hls/${lesson.id}` };
}

/* --------------------------------- Bunny --------------------------------- */

export function bunnyEmbedUrl(videoId: string) {
  const lib = secret("BUNNY_LIBRARY_ID");
  const key = secret("BUNNY_TOKEN_KEY");
  if (!lib || !key) throw new Error("BUNNY_LIBRARY_ID / BUNNY_TOKEN_KEY not set");
  const expires = Math.floor(Date.now() / 1000) + SEGMENT_TTL_SEC;
  // Bunny embed token auth: SHA256_HEX(token_key + video_id + expiration)
  const token = crypto.createHash("sha256").update(key + videoId + expires).digest("hex");
  const q = new URLSearchParams({ token, expires: String(expires), autoplay: "false", preload: "true", responsive: "true" });
  return `https://iframe.mediadelivery.net/embed/${lib}/${videoId}?${q}`;
}

/* ---------------------------------- AWS ---------------------------------- */

let s3c: S3Client | null = null;
let s3For = "";
function s3() {
  const id = `${secret("COURSE_S3_REGION")}|${secret("COURSE_S3_ACCESS_KEY_ID")}|${secret("COURSE_S3_SECRET_ACCESS_KEY").slice(-6)}`;
  if (s3For !== id) s3c = null;
  s3For = id;
  s3c ??= new S3Client({
    region: secret("COURSE_S3_REGION") || "ap-south-1",
    credentials: {
      accessKeyId: secret("COURSE_S3_ACCESS_KEY_ID"),
      secretAccessKey: secret("COURSE_S3_SECRET_ACCESS_KEY"),
    },
  });
  return s3c;
}
const bucket = () => {
  const b = secret("COURSE_S3_BUCKET");
  if (!b) throw new Error("COURSE_S3_BUCKET not set");
  return b;
};

async function signObject(key: string) {
  const cf = secret("CLOUDFRONT_DOMAIN");
  if (cf && secret("CLOUDFRONT_KEY_PAIR_ID") && secret("CLOUDFRONT_PRIVATE_KEY")) {
    return cfSign({
      url: `https://${cf.replace(/^https?:\/\//, "").replace(/\/$/, "")}/${key.split("/").map(encodeURIComponent).join("/")}`,
      keyPairId: secret("CLOUDFRONT_KEY_PAIR_ID"),
      privateKey: secret("CLOUDFRONT_PRIVATE_KEY").replace(/\n/g, "\n"),
      dateLessThan: new Date(Date.now() + SEGMENT_TTL_SEC * 1000).toISOString(),
    });
  }
  return getSignedUrl(s3(), new GetObjectCommand({ Bucket: bucket(), Key: key }), { expiresIn: SEGMENT_TTL_SEC });
}

/**
 * Reads the private playlist and rewrites it: every segment becomes a short-lived signed URL,
 * and the key URI points at our authenticated key endpoint. Nothing in S3 is public.
 */
export async function signedPlaylist(lesson: LessonVideo) {
  const prefix = lesson.awsPrefix!.replace(/\/$/, "");
  const obj = await s3().send(new GetObjectCommand({ Bucket: bucket(), Key: `${prefix}/index.m3u8` }));
  const text = await obj.Body!.transformToString();
  const out: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("#EXT-X-KEY")) {
      out.push(line.replace(/URI="[^"]*"/, `URI="/api/learn/key/${lesson.id}"`));
    } else if (line.startsWith("#")) {
      out.push(line);
    } else {
      if (line.includes("..") || line.startsWith("/") || /^https?:/i.test(line)) continue; // only local segment names
      out.push(await signObject(`${prefix}/${line}`));
    }
  }
  return out.join("\n") + "\n";
}

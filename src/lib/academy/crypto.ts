// No "server-only" here: also used by the upload scripts (run with tsx).
import crypto from "node:crypto";

function masterKey(purpose: string) {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET must be set (32+ chars)");
  return crypto.createHmac("sha256", s).update(purpose).digest();
}

/** AES-256-GCM so HLS keys are never stored in plain text in the database. */
export function sealSecret(plain: Buffer): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", masterKey("hls-key"), iv);
  const enc = Buffer.concat([c.update(plain), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64url")).join(".");
}

export function openSecret(sealed: string): Buffer {
  const [iv, tag, enc] = sealed.split(".").map((p) => Buffer.from(p, "base64url"));
  const d = crypto.createDecipheriv("aes-256-gcm", masterKey("hls-key"), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]);
}

export const sha256 = (v: string) => crypto.createHash("sha256").update(v).digest("hex");
export const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString("base64url");

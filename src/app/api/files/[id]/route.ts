import { readPublicDb } from "@/lib/storage";

/** Serves public images stored in Postgres (immutable: a new upload gets a new id). */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-z0-9]{20,40}$/i.test(id)) return new Response("Not found", { status: 404 });
  const f = await readPublicDb(id);
  if (!f || !f.contentType.startsWith("image/")) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(f.data), {
    headers: {
      "Content-Type": f.contentType === "image/svg+xml" ? "image/svg+xml" : f.contentType,
      "Content-Length": String(f.size),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      ...(f.contentType === "image/svg+xml" ? { "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox" } : {}),
    },
  });
}

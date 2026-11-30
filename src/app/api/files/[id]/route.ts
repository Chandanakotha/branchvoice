import { fileIds } from "@/lib/config";
import { currentUser } from "@/server/auth";
import { readUpload } from "@/server/files";
import { ApiError, route } from "@/server/http";
import { read } from "@/server/store";

export const dynamic = "force-dynamic";

/** Files in a published scanner are public (visitors need them); everything else is owner-only. */
export const GET = route<{ id: string }>(async (req, { id }) => {
  const db = await read();
  const record = db.files.find((f) => f.id === id);
  if (!record) throw new ApiError(404, "File not found.");
  const isPublic = fileIds(db.scanners.map((s) => s.published)).has(id);
  if (!isPublic && (await currentUser(req))?.id !== record.ownerId) throw new ApiError(404, "File not found.");
  const bytes = await readUpload(record).catch(() => { throw new ApiError(404, "File not found."); });
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": record.mime,
      "Content-Length": String(bytes.length),
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(record.name)}`,
      "Cache-Control": isPublic ? "public, max-age=300" : "private, no-store",
      "X-Content-Type-Options": "nosniff",
      // Only this site may embed an upload, and an uploaded image may never run anything.
      "Content-Security-Policy": record.mime === "application/pdf" ? "frame-ancestors 'self'" : "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'self'",
      "X-Frame-Options": "SAMEORIGIN",
    },
  });
});

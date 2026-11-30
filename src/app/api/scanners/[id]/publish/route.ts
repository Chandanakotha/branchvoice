import { buildSnapshot } from "@/lib/config";
import { requireUser } from "@/server/auth";
import { ownBank, ownScanner, scannerView } from "@/server/data";
import { collectGarbage, deleteUploads, unreadableFiles } from "@/server/files";
import { ApiError, route } from "@/server/http";
import { read, update } from "@/server/store";

/** "Create Branch Scanner" and "Publish changes". The scanner id, and so the QR code, never changes. */
export const POST = route<{ id: string }>(async (req, { id }) => {
  const ownerId = await requireUser(req);
  // Uploaded files must still be readable, not merely listed.
  const before = await read();
  const draft = ownScanner(before, ownerId, id);
  const lost = await unreadableFiles(before, buildSnapshot(ownBank(before, ownerId, draft.bankId), draft, "check"));
  if (lost.length) {
    throw new ApiError(422, `Upload ${lost.length === 1 ? "this file" : "these files"} again: ${lost.join(", ")}.`);
  }
  const { view, dead } = await update((db) => {
    const s = ownScanner(db, ownerId, id);
    const bank = ownBank(db, ownerId, s.bankId);
    const errors = scannerView(db, s).issues.filter((i) => i.level === "error");
    if (errors.length) throw new ApiError(422, "Fix the highlighted problems first.", { issues: errors });
    const now = new Date().toISOString();
    s.published = buildSnapshot(bank, s, now);
    s.publishedAt = now;
    s.updatedAt = now;
    return { view: scannerView(db, s), dead: collectGarbage(db) };
  });
  await deleteUploads(dead);
  return view;
});

import { requireUser } from "@/server/auth";
import { ownBank, ownScanner } from "@/server/data";
import { assertRoom, collectGarbage, deleteUploads, maxImage, maxPdf, toRef, writeUpload } from "@/server/files";
import { ApiError, route } from "@/server/http";
import { clientIp, limit } from "@/server/ratelimit";
import { read, update, type FileKind, type FileRecord } from "@/server/store";

const KINDS: FileKind[] = ["logo", "blank", "filled", "photo"];

export const POST = route(async (req) => {
  const ownerId = await requireUser(req);
  limit([{ key: `upload:${ownerId}`, limit: 40, windowMs: 60_000 }, { key: `upload-ip:${clientIp(req)}`, limit: 80, windowMs: 60_000 }], "Too many uploads at once. Please wait a minute.");
  const length = Number(req.headers.get("content-length"));
  if (!length) throw new ApiError(411, "The upload size is missing. Please try again.");
  if (length > Math.max(maxImage(), maxPdf()) + 1024 * 1024) throw new ApiError(413, "The file is too large.");
  const form = await req.formData().catch(() => { throw new ApiError(400, "The upload was incomplete. Please try again."); });
  const file = form.get("file");
  const kind = form.get("kind") as FileKind;
  if (!(file instanceof File) || !file.size || !KINDS.includes(kind)) throw new ApiError(400, "Choose a file to upload.");

  const db = await read();
  const bank = ownBank(db, ownerId, form.get("bankId"));
  const scannerId = form.get("scannerId") ? ownScanner(db, ownerId, form.get("scannerId")).id : null;

  const record = await writeUpload(file, { ownerId, bankId: bank.id, scannerId, kind });
  let dead: FileRecord[] = [];
  try {
    await update((d) => {
      // Files replaced or deleted a while ago must not keep counting against the quota.
      dead = collectGarbage(d, undefined, 10 * 60_000, ownerId);
      assertRoom(d, ownerId, record.size);
      d.files.push(record);
    });
  } catch (e) {
    await deleteUploads([record]);
    throw e;
  }
  await deleteUploads(dead);
  return { file: toRef(record) };
});

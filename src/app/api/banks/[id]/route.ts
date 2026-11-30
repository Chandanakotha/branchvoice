import { requireUser } from "@/server/auth";
import { fileLookup, ownBank } from "@/server/data";
import { collectGarbage, deleteUploads } from "@/server/files";
import { ApiError, readJson, route } from "@/server/http";
import * as clean from "@/server/sanitize";
import { read, update } from "@/server/store";

export const dynamic = "force-dynamic";
type P = { id: string };

export const GET = route<P>(async (req, { id }) => {
  const ownerId = await requireUser(req);
  return { bank: ownBank(await read(), ownerId, id) };
});

/** Only the fields that are sent are changed. */
export const PUT = route<P>(async (req, { id }) => {
  const ownerId = await requireUser(req);
  const body = await readJson(req);
  const { bank, dead } = await update((db) => {
    const bank = ownBank(db, ownerId, id);
    const look = fileLookup(db, ownerId, bank.id, typeof body.scannerId === "string" && db.scanners.some((s) => s.id === body.scannerId && s.ownerId === ownerId) ? body.scannerId : null);
    if (body.name !== undefined) {
      const name = clean.str(body.name, 80).trim();
      if (name.length < 2) throw new ApiError(400, "The bank needs a name.");
      if (db.banks.some((b) => b.ownerId === ownerId && b.id !== bank.id && b.name.toLowerCase() === name.toLowerCase())) {
        throw new ApiError(409, `You already have another bank profile named "${name}".`);
      }
      bank.name = name;
    }
    if (body.bankType !== undefined) bank.bankType = clean.str(body.bankType, 80);
    if (body.notes !== undefined) bank.notes = clean.str(body.notes, 1000);
    if (body.logo !== undefined) bank.logo = clean.fileRef(body.logo, look);
    if (body.services !== undefined) {
      const next = clean.services(body.services, look);
      // Standard services can be switched off per branch but never removed.
      for (const old of bank.services) if (old.key !== "custom" && !next.some((s) => s.id === old.id)) next.push(old);
      bank.services = next;
    }
    bank.updatedAt = new Date().toISOString();
    return { bank, dead: collectGarbage(db) };
  });
  await deleteUploads(dead);
  return { bank };
});

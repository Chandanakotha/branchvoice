import { isWebAddress } from "@/lib/config";
import { requireUser } from "@/server/auth";
import { fileLookup, ownBank, ownScanner, scannerView } from "@/server/data";
import { collectGarbage, deleteUploads } from "@/server/files";
import { ApiError, readJson, route } from "@/server/http";
import * as clean from "@/server/sanitize";
import { read, update } from "@/server/store";

export const dynamic = "force-dynamic";
type P = { id: string };

export const GET = route<P>(async (req, { id }) => {
  const ownerId = await requireUser(req);
  const db = await read();
  return scannerView(db, ownScanner(db, ownerId, id));
});

/** Saves the working copy. Customers keep seeing the published version until it is published again. */
export const PUT = route<P>(async (req, { id }) => {
  const ownerId = await requireUser(req);
  const body = await readJson(req);
  const { view, dead } = await update((db) => {
    const s = ownScanner(db, ownerId, id);
    if (body.bankId !== undefined && body.bankId !== s.bankId) {
      if (s.published) throw new ApiError(409, "The bank cannot be changed after the scanner has been created.");
      s.bankId = ownBank(db, ownerId, body.bankId).id;
      // Service ids belong to the old bank, so service choices are reset; the branch layout is kept.
      s.serviceOverrides = {};
      s.disabledServiceIds = [];
      const keep = new Set(s.extraServices.map((x) => x.id));
      s.locations = s.locations.map((l) => ({ ...l, serviceIds: l.serviceIds.filter((i) => keep.has(i)) }));
    }
    const look = fileLookup(db, ownerId, s.bankId, s.id);
    if (body.branch !== undefined) s.branch = clean.branch(body.branch);
    if (body.ownerContact !== undefined) s.ownerContact = clean.ownerContact(body.ownerContact);
    if (body.requireBranchId !== undefined) s.requireBranchId = body.requireBranchId === true;
    if (body.serviceOverrides !== undefined) s.serviceOverrides = clean.overrides(body.serviceOverrides, look);
    if (body.extraServices !== undefined) s.extraServices = clean.services(body.extraServices, look);
    if (body.disabledServiceIds !== undefined) s.disabledServiceIds = clean.idList(body.disabledServiceIds);
    if (body.locations !== undefined) s.locations = clean.locations(body.locations, look);
    if (body.qrBaseUrl !== undefined) {
      const url = clean.str(body.qrBaseUrl, 200).trim().replace(/\/+$/, "");
      if (url && !isWebAddress(url)) throw new ApiError(400, "Enter a web address starting with http:// or https://.");
      s.qrBaseUrl = url;
    }
    s.updatedAt = new Date().toISOString();
    return { view: scannerView(db, s), dead: collectGarbage(db) };
  });
  await deleteUploads(dead);
  return view;
});

export const DELETE = route<P>(async (req, { id }) => {
  const ownerId = await requireUser(req);
  const dead = await update((db) => {
    const s = ownScanner(db, ownerId, id);
    db.scanners = db.scanners.filter((x) => x.id !== s.id);
    return collectGarbage(db, s.id);
  });
  await deleteUploads(dead);
  return { ok: true };
});

import { randomUUID } from "node:crypto";
import type { ScannerRecord } from "@/lib/types";
import { blankBranch, defaultLocations } from "@/lib/templates";
import { requireUser } from "@/server/auth";
import { ownBank, scannerSummary } from "@/server/data";
import { num } from "@/server/env";
import { ApiError, readJson, route } from "@/server/http";
import { limit } from "@/server/ratelimit";
import { read, update } from "@/server/store";

export const dynamic = "force-dynamic";

export const GET = route(async (req) => {
  const ownerId = await requireUser(req);
  const db = await read();
  const scanners = db.scanners.filter((s) => s.ownerId === ownerId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return { scanners: scanners.map((s) => scannerSummary(db, s)) };
});

/** Starts a draft for one of the owner's banks. */
export const POST = route(async (req) => {
  const ownerId = await requireUser(req);
  const body = await readJson(req);
  limit([{ key: `create:${ownerId}`, limit: 30, windowMs: 60_000 }]);
  return update((db) => {
    const bank = ownBank(db, ownerId, body.bankId);
    if (db.scanners.filter((s) => s.ownerId === ownerId).length >= num("MAX_SCANNERS_PER_OWNER", 50)) throw new ApiError(409, "You have reached the limit of scanners for one account.");
    const now = new Date().toISOString();
    const scanner: ScannerRecord = {
      id: `sc_${randomUUID().replace(/-/g, "").slice(0, 16)}`, ownerId, bankId: bank.id, branch: blankBranch(),
      ownerContact: { name: "", email: ownerId.includes("@") ? ownerId : "" },
      requireBranchId: false, serviceOverrides: {}, extraServices: [], disabledServiceIds: [], locations: defaultLocations(),
      qrBaseUrl: "", published: null, publishedAt: null, createdAt: now, updatedAt: now,
    };
    db.scanners.push(scanner);
    return { id: scanner.id };
  });
});

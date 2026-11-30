/** Ownership-checked lookups shared by the API routes. */
import type { BankProfile, BankSummary, ScannerRecord, ScannerSummary, Snapshot } from "@/lib/types";
import { buildSnapshot, effectiveServices, findIssues, scannerStatus, snapshotIssues } from "@/lib/config";
import { SAMPLE_ID, SAMPLE_SNAPSHOT } from "@/lib/sample";
import { read, type DB } from "./store";
import { currentUser } from "./auth";
import { toRef } from "./files";
import { ApiError } from "./http";

/** Someone else's item is reported exactly like a missing one. */
export function ownBank(db: DB, ownerId: string, id: unknown): BankProfile {
  const bank = db.banks.find((b) => b.id === id && b.ownerId === ownerId);
  if (!bank) throw new ApiError(404, "Bank profile not found for your account.");
  return bank;
}

export function ownScanner(db: DB, ownerId: string, id: unknown): ScannerRecord {
  const s = db.scanners.find((x) => x.id === id && x.ownerId === ownerId);
  if (!s) throw new ApiError(404, "Scanner not found for your account.");
  return s;
}

/** Only files this owner uploaded for this bank or scanner may be referenced. */
export const fileLookup = (db: DB, ownerId: string, bankId: string, scannerId: string | null) => (fileId: string) => {
  const f = db.files.find((x) => x.id === fileId && x.ownerId === ownerId && (x.bankId === bankId || (!!scannerId && x.scannerId === scannerId)));
  return f ? toRef(f) : null;
};

export function scannerView(db: DB, s: ScannerRecord) {
  const bank = db.banks.find((b) => b.id === s.bankId)!;
  const others = db.scanners.filter((x) => x.bankId === s.bankId && x.id !== s.id);
  return { scanner: s, bank, status: scannerStatus(bank, s), issues: findIssues(bank, s, others), siblingCount: others.length };
}

export function scannerSummary(db: DB, s: ScannerRecord): ScannerSummary {
  const bank = db.banks.find((b) => b.id === s.bankId)!;
  // Lists show what customers see once a scanner exists, and the draft before that.
  const shown = s.published ?? { bank, branch: s.branch };
  return {
    id: s.id, bankName: shown.bank.name, bankLogo: shown.bank.logo, branchName: shown.branch.name, branchCode: shown.branch.code,
    city: shown.branch.city, status: scannerStatus(bank, s), qrBaseUrl: s.qrBaseUrl, createdAt: s.createdAt, updatedAt: s.updatedAt,
  };
}

export function bankSummary(db: DB, b: BankProfile): BankSummary {
  return {
    id: b.id, name: b.name, logo: b.logo, bankType: b.bankType, serviceCount: b.services.length,
    formCount: effectiveServices(b, { serviceOverrides: {}, extraServices: [], disabledServiceIds: [] }).filter((e) => e.service.mode === "form" && e.service.formName.trim()).length,
    scannerCount: db.scanners.filter((s) => s.bankId === b.id).length,
  };
}

/** The configuration a visitor (or the owner, in preview) may load for one scanner. */
export async function loadSnapshot(req: Request, id: string, preview: boolean): Promise<Snapshot> {
  if (id === SAMPLE_ID) return SAMPLE_SNAPSHOT;
  const db = await read();
  if (preview) {
    const user = await currentUser(req);
    if (!user) throw new ApiError(401, "Sign in to preview this scanner.");
    const s = ownScanner(db, user.id, id);
    return buildSnapshot(ownBank(db, user.id, s.bankId), s, `preview-${s.updatedAt}`);
  }
  const published = db.scanners.find((x) => x.id === id)?.published;
  // A configuration saved by an older version that no longer passes the checks is not served.
  if (!published || snapshotIssues(published).length) throw new ApiError(404, "This scanner is not available. It may not be set up completely yet.");
  return published;
}

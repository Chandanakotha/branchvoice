/** Uploaded forms, photos and logos: validated by content, stored per bank and scanner. */
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import type { FileRef } from "@/lib/types";
import { fileIds } from "@/lib/config";
import { dataDir, type DB, type FileKind, type FileRecord } from "./store";
import { ApiError } from "./http";
import { num } from "./env";

const MB = 1024 * 1024;
export const maxImage = () => num("MAX_IMAGE_MB", 8) * MB;
export const maxPdf = () => num("MAX_PDF_MB", 12) * MB;
/** Storage one owner may use across all banks and scanners, and the ceiling for the whole server. */
export const ownerQuota = () => num("UPLOAD_QUOTA_MB", 60) * MB;
export const serverQuota = () => num("UPLOAD_TOTAL_MB", 2048) * MB;
const EXT: Record<string, string> = { "application/pdf": "pdf", "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

/** Trust the file's bytes, never its name or declared type. */
export function sniff(b: Buffer): string | null {
  if (b.length > 4 && b.subarray(0, 5).toString("latin1") === "%PDF-") return "application/pdf";
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length > 12 && b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP") return "image/webp";
  return null;
}

/** The first bytes say what a file claims to be; this checks that the rest is plausibly that. */
export function intact(b: Buffer, mime: string): boolean {
  const tail = (n: number) => b.subarray(Math.max(0, b.length - n));
  if (mime === "image/png") return b.length > 40 && b.subarray(12, 16).toString("latin1") === "IHDR" && tail(64).includes("IEND");
  if (mime === "image/jpeg") return b.length > 20 && b.includes(Buffer.from([0xff, 0xd9]), 3);
  if (mime === "image/webp") return b.length > 20 && b.readUInt32LE(4) + 8 <= b.length + 1;
  if (mime === "application/pdf") {
    // Documents that declare scripts or program launches are refused.
    return tail(1024).includes("%%EOF") && !/\/(JavaScript|JS|Launch)[\s/<([]/.test(b.toString("latin1"));
  }
  return false;
}

/** Throws unless the owner (and the server) have room for another `size` bytes. Run inside `update`. */
export function assertRoom(db: DB, ownerId: string, size: number) {
  const sum = (list: FileRecord[]) => list.reduce((n, f) => n + f.size, 0);
  const used = sum(db.files.filter((f) => f.ownerId === ownerId));
  if (used + size > ownerQuota()) {
    const mb = (n: number) => (n / MB).toFixed(1);
    throw new ApiError(413, `Storage limit reached: you are using ${mb(used)} MB of ${mb(ownerQuota())} MB. Delete some files, wait ten minutes, then try again.`);
  }
  if (sum(db.files) + size > serverQuota()) throw new ApiError(507, "This server's upload storage is full. Please contact whoever runs it.");
}

export const toRef = (f: FileRecord): FileRef => ({ id: f.id, name: f.name, mime: f.mime, size: f.size, url: `/api/files/${f.id}` });

export async function writeUpload(file: File, meta: { ownerId: string; bankId: string; scannerId: string | null; kind: FileKind }): Promise<FileRecord> {
  const limits = `The limit is ${maxImage() / MB} MB for images and ${maxPdf() / MB} MB for PDFs.`;
  if (file.size > Math.max(maxPdf(), maxImage())) throw new ApiError(413, `The file is too large. ${limits}`);
  const bytes = Buffer.from(await file.arrayBuffer());
  const mime = sniff(bytes);
  const pdfAllowed = meta.kind === "blank" || meta.kind === "filled";
  if (!mime || (mime === "application/pdf" && !pdfAllowed)) {
    throw new ApiError(415, pdfAllowed ? "Upload a PDF, JPG, PNG or WebP file." : "Upload a JPG, PNG or WebP image.");
  }
  if (bytes.length > (mime === "application/pdf" ? maxPdf() : maxImage())) throw new ApiError(413, `The file is too large. ${limits}`);
  if (!intact(bytes, mime)) throw new ApiError(415, "This file is damaged, incomplete or contains active content. Please choose another.");

  const id = randomUUID().replace(/-/g, "");
  const rel = path.posix.join("uploads", meta.bankId, meta.scannerId ?? "bank", `${meta.kind}-${id}.${EXT[mime]}`);
  const abs = path.join(dataDir(), rel);
  await mkdir(path.dirname(abs), { recursive: true });
  await writeFile(abs, bytes);
  const name = (file.name || `${meta.kind}.${EXT[mime]}`).replace(/[\u0000-\u001f<>:"/\\|?*]+/g, "_").slice(0, 120);
  return { id, ...meta, name, mime, size: bytes.length, path: rel, createdAt: new Date().toISOString() };
}

/** Where a record's bytes live. Refuses anything outside the uploads folder. */
export function uploadPath(f: Pick<FileRecord, "path">): string {
  const root = path.join(dataDir(), "uploads") + path.sep;
  const abs = path.resolve(dataDir(), f.path);
  if (!abs.startsWith(root)) throw new ApiError(404, "File not found.");
  return abs;
}

export const readUpload = async (f: FileRecord) => readFile(uploadPath(f));

export const deleteUploads = (records: FileRecord[]) =>
  Promise.all(records.map(async (f) => rm(uploadPath(f), { force: true })).map((p) => p.catch(() => {})));

/** Names of files a configuration points to that are missing or truncated on disk. */
export async function unreadableFiles(db: DB, config: unknown): Promise<string[]> {
  const bad: string[] = [];
  for (const id of fileIds(config)) {
    const record = db.files.find((f) => f.id === id);
    const info = record ? await stat(uploadPath(record)).catch(() => null) : null;
    if (!record || !info || info.size !== record.size) bad.push(record?.name ?? "a removed file");
  }
  return bad;
}

/**
 * Remove records nothing points to any more and return them so their bytes can be deleted.
 * Recent uploads are kept for an hour because they may not have been saved into a form yet.
 */
export function collectGarbage(db: DB, deletedScannerId?: string, graceMs = 60 * 60_000, ownerId?: string): FileRecord[] {
  const used = fileIds([db.banks, db.scanners]);
  const cutoff = Date.now() - graceMs;
  const dead = db.files.filter((f) => !used.has(f.id) && (!ownerId || f.ownerId === ownerId)
    && ((!!deletedScannerId && f.scannerId === deletedScannerId) || Date.parse(f.createdAt) < cutoff));
  if (dead.length) {
    const ids = new Set(dead.map((f) => f.id));
    db.files = db.files.filter((f) => !ids.has(f.id));
  }
  return dead;
}

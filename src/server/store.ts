/**
 * Local persistence: one JSON database plus an uploads folder, both under the data directory.
 * Writes are serialised and atomic (write a temp file, then rename), so a crash or restart
 * never leaves a half-written database. Suitable for a single server process.
 */
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import type { BankProfile, ScannerRecord } from "@/lib/types";

export type FileKind = "logo" | "blank" | "filled" | "photo";

export interface FileRecord {
  id: string;
  ownerId: string;
  bankId: string;
  scannerId: string | null;
  kind: FileKind;
  name: string;
  mime: string;
  size: number;
  /** Relative to the data directory. */
  path: string;
  createdAt: string;
}

export interface LoginCode {
  id: string;
  email: string;
  salt: string;
  codeHash: string;
  tokenHash: string;
  expiresAt: number;
  createdAt: number;
  attempts: number;
  used: boolean;
}

/** "email" sessions proved control of an address. "demo" sessions own only their own demo workspace. */
export type AuthMethod = "email" | "demo";
export interface SessionRecord { tokenHash: string; ownerId: string; method: AuthMethod; expiresAt: number }
/** A demo workspace. Only the hash of its recovery key is stored. */
export interface DemoAccount { ownerId: string; keyHash: string; createdAt: number }

export interface DB {
  version: 1;
  banks: BankProfile[];
  scanners: ScannerRecord[];
  files: FileRecord[];
  codes: LoginCode[];
  sessions: SessionRecord[];
  demoAccounts: DemoAccount[];
}

export const dataDir = () => path.resolve(process.env.BRANCHVOICE_DATA_DIR || path.join(/* turbopackIgnore: true */ process.cwd(), "data"));
const dbFile = () => path.join(dataDir(), "db.json");
const empty = (): DB => ({ version: 1, banks: [], scanners: [], files: [], codes: [], sessions: [], demoAccounts: [] });

export async function read(): Promise<DB> {
  let raw: string;
  try {
    raw = await retry(() => readFile(dbFile(), "utf8"));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return empty();
    throw e;
  }
  // A damaged file throws here on purpose: never silently replace saved scanners with an empty database.
  return migrate({ ...empty(), ...(JSON.parse(raw) as DB) });
}

/** Bring data saved by earlier versions up to date. */
function migrate(db: DB): DB {
  type Legacy = { ownerId?: string; ownerEmail?: string };
  for (const r of [...db.banks, ...db.scanners, ...db.files] as Legacy[]) {
    if (!r.ownerId && r.ownerEmail) r.ownerId = r.ownerEmail;
    delete r.ownerEmail;
  }
  for (const s of db.scanners) s.ownerContact ??= { name: "", email: "" };
  // Sessions from the old on-screen-code sign-in proved nothing, so they are dropped.
  db.sessions = db.sessions.filter((s) => s.method === "email" || s.method === "demo");
  return db;
}

/** Windows (and sync tools such as OneDrive) can briefly lock a file; try again before giving up. */
async function retry<T>(fn: () => Promise<T>): Promise<T> {
  for (let i = 0; ; i++) {
    try { return await fn(); }
    catch (e) {
      const code = (e as NodeJS.ErrnoException).code ?? "";
      if (i >= 8 || !["EPERM", "EACCES", "EBUSY"].includes(code)) throw e;
      await new Promise((r) => setTimeout(r, 25 * (i + 1)));
    }
  }
}

const g = globalThis as typeof globalThis & { __bvLock?: Promise<unknown> };

/** Read, change and save the database as one step. Nothing is saved if `change` throws. */
export function update<T>(change: (db: DB) => T | Promise<T>): Promise<T> {
  const run = (g.__bvLock ?? Promise.resolve()).then(async () => {
    const db = await read();
    const result = await change(db);
    await mkdir(dataDir(), { recursive: true });
    const tmp = `${dbFile()}.${process.pid}.tmp`;
    await writeFile(tmp, JSON.stringify(db, null, 1), "utf8");
    try { await retry(() => rename(tmp, dbFile())); }
    catch (e) { await unlink(tmp).catch(() => {}); throw e; }
    return result;
  });
  g.__bvLock = run.catch(() => {});
  return run;
}

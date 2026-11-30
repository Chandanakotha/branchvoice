/**
 * Who owns what.
 *  - Email accounts: a one-time code or link sent by a configured email service, never shown by the app.
 *  - Demo workspaces: a random private account with no email. It is a separate namespace ("demo:…"),
 *    so it can never reach anything owned by an email address.
 * Only hashes of codes, tokens, session cookies and recovery keys are stored.
 */
import { createHash, randomBytes, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { read, update, type AuthMethod, type DB } from "./store";
import { ApiError } from "./http";
import { emailEnabled, publicBaseUrl, sendSignInEmail } from "./email";
import { demoEnabled, num } from "./env";

const COOKIE = "bv_session";
const CODE_TTL = 15 * 60_000;
const SESSION_TTL: Record<AuthMethod, number> = { email: 7 * 24 * 60 * 60_000, demo: 30 * 24 * 60 * 60_000 };
const MAX_ATTEMPTS = 5;
const MAX_REQUESTS = 5;
/** Across all addresses, so the server cannot be used to flood strangers with email. */
const MAX_REQUESTS_TOTAL = 200;

const sha = (v: string) => createHash("sha256").update(v).digest("hex");
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export interface User { id: string; method: AuthMethod }

export const SETUP_REQUIRED = "Email sign-in is not set up on this server. It needs RESEND_API_KEY, EMAIL_FROM and PUBLIC_BASE_URL. You can use a demo workspace instead.";

/** ":" is refused, so an email address can never look like a demo workspace id. */
export function cleanEmail(v: unknown): string {
  const email = typeof v === "string" ? v.trim().toLowerCase() : "";
  if (email.length > 200 || !/^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]{2,}$/.test(email)) throw new ApiError(400, "Enter a valid email address.");
  return email;
}

/** Email a one-time code and link. The response contains neither, and says nothing about what the address owns. */
export async function requestCode(email: string) {
  if (!emailEnabled()) throw new ApiError(503, SETUP_REQUIRED);
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const token = randomBytes(32).toString("hex");
  const salt = randomBytes(8).toString("hex");
  const id = randomUUID();
  const now = Date.now();

  await update((db) => {
    expire(db, now);
    if (db.codes.filter((c) => c.email === email).length >= MAX_REQUESTS) {
      throw new ApiError(429, "Too many codes were requested for this email. Please wait 15 minutes.");
    }
    if (db.codes.length >= MAX_REQUESTS_TOTAL) throw new ApiError(429, "Too many sign-in requests right now. Please try again in a few minutes.");
    db.codes.push({ id, email, salt, codeHash: sha(salt + code), tokenHash: sha(token), expiresAt: now + CODE_TTL, createdAt: now, attempts: 0, used: false });
  });

  try {
    await sendSignInEmail(email, code, `${publicBaseUrl()}/signin?token=${token}`);
  } catch (e) {
    console.error("Sign-in email failed:", (e as Error).message);
    await update((db) => { db.codes = db.codes.filter((c) => c.id !== id); });
    throw new ApiError(502, "The email could not be sent. Please try again later.");
  }
  return { sent: true as const };
}

/** Complete an email sign-in. */
export async function verify(input: { email?: unknown; code?: unknown; token?: unknown }, req: Request) {
  if (!emailEnabled()) throw new ApiError(503, SETUP_REQUIRED);
  const session = randomBytes(32).toString("hex");
  const now = Date.now();
  // Errors are returned, not thrown, so that failed attempts are saved and counted.
  const result = await update((db): { email: string } | { error: string } => {
    let email: string;
    if (typeof input.token === "string" && input.token) {
      const hash = sha(input.token);
      const hit = db.codes.find((c) => !c.used && c.expiresAt > now && same(c.tokenHash, hash));
      if (!hit) return { error: "This link has expired or was already used. Request a new one." };
      hit.used = true;
      email = hit.email;
    } else {
      email = cleanEmail(input.email);
      const code = typeof input.code === "string" ? input.code.replace(/\s/g, "") : "";
      const live = db.codes.filter((c) => c.email === email && !c.used && c.expiresAt > now && c.attempts < MAX_ATTEMPTS);
      if (!live.length) return { error: "That code has expired or had too many tries. Request a new one." };
      const hit = live.find((c) => same(c.codeHash, sha(c.salt + code)));
      if (!hit) {
        for (const c of live) c.attempts += 1;
        return { error: "That code is not correct." };
      }
      hit.used = true;
    }
    db.sessions.push({ tokenHash: sha(session), ownerId: email, method: "email", expiresAt: now + SESSION_TTL.email });
    return { email };
  });
  if ("error" in result) throw new ApiError(400, result.error);
  return { user: { id: result.email, method: "email" } as User, cookie: cookie(session, SESSION_TTL.email / 1000, req) };
}

const normalizeKey = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** 100 random bits, in letters and digits that are hard to confuse. */
function newRecoveryKey() {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const raw = Array.from({ length: 20 }, () => abc[randomInt(abc.length)]).join("");
  return `BVD-${raw.match(/.{5}/g)!.join("-")}`;
}

/** Start a new, empty demo workspace. The recovery key is returned once, to the person who created it. */
export async function createDemo(req: Request) {
  if (!demoEnabled()) throw new ApiError(403, "Demo workspaces are switched off on this server.");
  const ownerId = `demo:${randomBytes(12).toString("hex")}`;
  const recoveryKey = newRecoveryKey();
  const session = randomBytes(32).toString("hex");
  const now = Date.now();
  await update((db) => {
    expire(db, now);
    // Forget workspaces that were abandoned without ever saving anything.
    const used = new Set([...db.banks, ...db.scanners, ...db.files].map((r) => r.ownerId));
    db.demoAccounts = db.demoAccounts.filter((a) => used.has(a.ownerId) || a.createdAt > now - 24 * 60 * 60_000);
    if (db.demoAccounts.length >= num("DEMO_MAX_WORKSPACES", 500)) throw new ApiError(429, "This server has reached its limit of demo workspaces.");
    db.demoAccounts.push({ ownerId, keyHash: sha(normalizeKey(recoveryKey)), createdAt: now });
    db.sessions.push({ tokenHash: sha(session), ownerId, method: "demo", expiresAt: now + SESSION_TTL.demo });
  });
  return { user: { id: ownerId, method: "demo" } as User, recoveryKey, cookie: cookie(session, SESSION_TTL.demo / 1000, req) };
}

/** Simulated recovery: the holder of a demo workspace's key can reopen that workspace and nothing else. */
export async function restoreDemo(key: unknown, req: Request) {
  if (!demoEnabled()) throw new ApiError(403, "Demo workspaces are switched off on this server.");
  const hash = sha(normalizeKey(typeof key === "string" ? key.slice(0, 80) : ""));
  const session = randomBytes(32).toString("hex");
  const now = Date.now();
  const ownerId = await update((db) => {
    const hit = db.demoAccounts.find((a) => same(a.keyHash, hash));
    if (!hit) throw new ApiError(400, "That recovery key does not match any demo workspace.");
    db.sessions.push({ tokenHash: sha(session), ownerId: hit.ownerId, method: "demo", expiresAt: now + SESSION_TTL.demo });
    return hit.ownerId;
  });
  return { user: { id: ownerId, method: "demo" } as User, cookie: cookie(session, SESSION_TTL.demo / 1000, req) };
}

function expire(db: DB, now: number) {
  db.codes = db.codes.filter((c) => c.expiresAt > now);
  db.sessions = db.sessions.filter((s) => s.expiresAt > now);
}

export function isHttps(req: Request) {
  return new URL(req.url).protocol === "https:" || req.headers.get("x-forwarded-proto")?.split(",")[0] === "https" || publicBaseUrl().startsWith("https://");
}

function cookie(value: string, maxAge: number, req: Request) {
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${isHttps(req) ? "; Secure" : ""}`;
}

const sessionToken = (req: Request) => req.headers.get("cookie")?.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([a-f0-9]{64})`))?.[1] ?? null;

export async function currentUser(req: Request): Promise<User | null> {
  const token = sessionToken(req);
  if (!token) return null;
  const hash = sha(token);
  const db = await read();
  const s = db.sessions.find((x) => x.tokenHash === hash && x.expiresAt > Date.now());
  if (!s || (s.method === "demo" && !demoEnabled())) return null;
  return { id: s.ownerId, method: s.method };
}

/** The signed-in owner's id. Every ownership check is made against this value. */
export async function requireUser(req: Request): Promise<string> {
  const user = await currentUser(req);
  if (!user) throw new ApiError(401, "Please sign in to continue.");
  return user.id;
}

export async function signOut(req: Request) {
  const token = sessionToken(req);
  if (token) await update((db) => { db.sessions = db.sessions.filter((s) => s.tokenHash !== sha(token)); });
  return cookie("", 0, req);
}

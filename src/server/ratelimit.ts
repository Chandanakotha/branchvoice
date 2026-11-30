/**
 * Sliding-window rate limits, kept in this server process's memory. That matches the single-server
 * storage model; several instances would need a shared store such as Redis.
 */
import { ApiError } from "./http";

export interface Rule { key: string; limit: number; windowMs: number }

const MAX_KEYS = 20_000;
interface Hit { times: number[]; windowMs: number }
const g = globalThis as typeof globalThis & { __bvHits?: Map<string, Hit> };
const hits: Map<string, Hit> = (g.__bvHits ??= new Map<string, Hit>());

/** Count one request against every rule, or refuse it (counting nothing) if any rule is full. */
export function limit(rules: Rule[], message = "Too many requests. Please wait a moment and try again.", now = Date.now()) {
  const live = rules.map((r) => {
    const id = `${r.key}|${r.windowMs}`;
    const times = (hits.get(id)?.times ?? []).filter((t) => t > now - r.windowMs);
    return { ...r, id, times };
  });
  const full = live.filter((r) => r.times.length >= r.limit);
  if (full.length) {
    const wait = Math.max(...full.map((r) => (r.times[r.times.length - r.limit] ?? now) + r.windowMs - now));
    const retry = Math.max(1, Math.ceil(wait / 1000));
    throw new ApiError(429, message, { retryAfter: retry }, { "Retry-After": String(retry) });
  }
  if (hits.size > MAX_KEYS) prune(now);
  for (const r of live) hits.set(r.id, { times: [...r.times, now], windowMs: r.windowMs });
}

function prune(now: number) {
  for (const [id, v] of hits) if (!v.times.some((t) => t > now - v.windowMs)) hits.delete(id);
  // Still full of live entries: drop the oldest. The server-wide rules keep protecting the service.
  for (const id of hits.keys()) {
    if (hits.size <= MAX_KEYS / 2) break;
    if (!id.startsWith("all:")) hits.delete(id);
  }
}

export const resetLimits = () => hits.clear();

/**
 * The caller's network address. `x-bv-client-ip` is overwritten from the socket by scripts/start.mjs,
 * so a browser cannot choose it. Behind a reverse proxy set TRUST_PROXY=1 to use the address the
 * proxy appended to X-Forwarded-For.
 */
export function clientIp(req: Request): string {
  if (process.env.TRUST_PROXY === "1") {
    const last = req.headers.get("x-forwarded-for")?.split(",").pop()?.trim();
    if (last) return last;
  }
  return req.headers.get("x-bv-client-ip") || "local";
}

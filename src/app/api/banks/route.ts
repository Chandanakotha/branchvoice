import { randomUUID } from "node:crypto";
import type { BankProfile } from "@/lib/types";
import { starterServices } from "@/lib/templates";
import { requireUser } from "@/server/auth";
import { bankSummary } from "@/server/data";
import { ApiError, readJson, route } from "@/server/http";
import { str } from "@/server/sanitize";
import { num } from "@/server/env";
import { limit } from "@/server/ratelimit";
import { read, update } from "@/server/store";

export const dynamic = "force-dynamic";

export const GET = route(async (req) => {
  const ownerId = await requireUser(req);
  const db = await read();
  return { banks: db.banks.filter((b) => b.ownerId === ownerId).map((b) => bankSummary(db, b)) };
});

export const POST = route(async (req) => {
  const ownerId = await requireUser(req);
  const body = await readJson(req);
  limit([{ key: `create:${ownerId}`, limit: 30, windowMs: 60_000 }]);
  const name = str(body.name, 80).trim();
  if (name.length < 2) throw new ApiError(400, "Enter the bank's name.");
  return update((db) => {
    if (db.banks.some((b) => b.ownerId === ownerId && b.name.toLowerCase() === name.toLowerCase())) {
      throw new ApiError(409, `You already have a bank profile named "${name}". Select it instead.`);
    }
    if (db.banks.filter((b) => b.ownerId === ownerId).length >= num("MAX_BANKS_PER_OWNER", 20)) throw new ApiError(409, "You have reached the limit of bank profiles for one account.");
    const now = new Date().toISOString();
    const bank: BankProfile = {
      id: `bank_${randomUUID().replace(/-/g, "").slice(0, 16)}`, ownerId: ownerId, name, logo: null,
      bankType: str(body.bankType, 80), notes: "", services: starterServices(body.withExamples !== false),
      createdAt: now, updatedAt: now,
    };
    db.banks.push(bank);
    return { bank };
  });
});

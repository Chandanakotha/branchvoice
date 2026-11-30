import { NextResponse } from "next/server";
import { verify } from "@/server/auth";
import { readJson, route } from "@/server/http";
import { clientIp, limit } from "@/server/ratelimit";

export const POST = route(async (req) => {
  const body = await readJson(req);
  limit([{ key: `auth-check:${clientIp(req)}`, limit: 20, windowMs: 15 * 60_000 }], "Too many attempts. Please wait a few minutes.");
  const { user, cookie } = await verify(body, req);
  return NextResponse.json({ user }, { headers: { "Set-Cookie": cookie, "Cache-Control": "no-store" } });
});

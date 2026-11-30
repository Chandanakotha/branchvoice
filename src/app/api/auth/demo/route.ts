import { NextResponse } from "next/server";
import { createDemo, restoreDemo } from "@/server/auth";
import { num } from "@/server/env";
import { readJson, route } from "@/server/http";
import { clientIp, limit } from "@/server/ratelimit";

/** Without a recovery key: start a demo workspace. With one: reopen that workspace (simulated recovery). */
export const POST = route(async (req) => {
  const body = await readJson(req);
  const ip = clientIp(req);
  const headers = (cookie: string) => ({ "Set-Cookie": cookie, "Cache-Control": "no-store" });
  if (body.recoveryKey !== undefined) {
    limit([{ key: `demo-restore:${ip}`, limit: 10, windowMs: 15 * 60_000 }, { key: "all:demo-restore", limit: 200, windowMs: 15 * 60_000 }], "Too many attempts. Please wait a few minutes.");
    const { user, cookie } = await restoreDemo(body.recoveryKey, req);
    return NextResponse.json({ user }, { headers: headers(cookie) });
  }
  limit([
    { key: `demo-new:${ip}`, limit: num("DEMO_LIMIT_PER_IP_HOUR", 20), windowMs: 60 * 60_000 },
    { key: "all:demo-new", limit: num("DEMO_LIMIT_ALL_HOUR", 100), windowMs: 60 * 60_000 },
  ], "Too many demo workspaces were started. Please try again later.");
  const { user, recoveryKey, cookie } = await createDemo(req);
  return NextResponse.json({ user, recoveryKey }, { headers: headers(cookie) });
});

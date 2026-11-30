import { access, constants, mkdir } from "node:fs/promises";
import { NextResponse } from "next/server";
import { dataDir, read } from "@/server/store";

export const dynamic = "force-dynamic";

/** For uptime checks: the server answers, and its storage can be read and written. */
export async function GET() {
  try {
    await mkdir(dataDir(), { recursive: true });
    await access(dataDir(), constants.W_OK);
    await read();
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("Health check failed:", (e as Error).message);
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}

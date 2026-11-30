import { NextResponse } from "next/server";

export class ApiError extends Error {
  constructor(public status: number, message: string, public extra: Record<string, unknown> = {}, public headers: Record<string, string> = {}) { super(message); }
}

type Ctx<P> = { params: Promise<P> };

/** Shared route wrapper: JSON responses, readable errors, and a same-origin check for changes. */
export function route<P = Record<string, never>>(fn: (req: Request, params: P) => Promise<unknown>) {
  return async (req: Request, ctx: Ctx<P>): Promise<Response> => {
    try {
      if (req.method !== "GET" && req.method !== "HEAD") assertSameOrigin(req);
      const out = await fn(req, await ctx.params);
      if (out instanceof Response) return out;
      return NextResponse.json(out ?? { ok: true }, { headers: { "Cache-Control": "no-store" } });
    } catch (e) {
      if (e instanceof ApiError) return NextResponse.json({ error: e.message, ...e.extra }, { status: e.status, headers: { "Cache-Control": "no-store", ...e.headers } });
      console.error(`${req.method} ${new URL(req.url).pathname} failed:`, e);
      return NextResponse.json({ error: "Something went wrong on the server. Please try again." }, { status: 500 });
    }
  };
}

function assertSameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return; // non-browser clients; the session cookie is SameSite=Lax for browsers
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  let from: string | null = null;
  try { from = new URL(origin).host; } catch {}
  if (from !== host) throw new ApiError(403, "This request came from another site and was blocked.");
}

export async function readJson<T = Record<string, unknown>>(req: Request): Promise<T> {
  if (Number(req.headers.get("content-length") ?? 0) > 1_500_000) throw new ApiError(413, "That is too much data to save at once.");
  const text = await req.text();
  if (text.length > 1_500_000) throw new ApiError(413, "That is too much data to save at once.");
  try {
    const v = JSON.parse(text || "{}");
    if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error();
    return v as T;
  } catch {
    throw new ApiError(400, "Invalid request.");
  }
}

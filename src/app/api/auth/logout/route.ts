import { NextResponse } from "next/server";
import { signOut } from "@/server/auth";
import { route } from "@/server/http";

export const POST = route(async (req) => NextResponse.json({ ok: true }, { headers: { "Set-Cookie": await signOut(req) } }));

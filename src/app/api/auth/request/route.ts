import { cleanEmail, requestCode } from "@/server/auth";
import { readJson, route } from "@/server/http";
import { clientIp, limit } from "@/server/ratelimit";

export const POST = route(async (req) => {
  const body = await readJson(req);
  limit([{ key: `auth-send:${clientIp(req)}`, limit: 10, windowMs: 15 * 60_000 }], "Too many sign-in requests. Please wait a few minutes.");
  return requestCode(cleanEmail(body.email));
});

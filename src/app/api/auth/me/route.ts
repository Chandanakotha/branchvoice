import { currentUser } from "@/server/auth";
import { emailEnabled } from "@/server/email";
import { demoEnabled } from "@/server/env";
import { route } from "@/server/http";

export const dynamic = "force-dynamic";
export const GET = route(async (req) => ({ user: await currentUser(req), emailEnabled: emailEnabled(), demoEnabled: demoEnabled() }));

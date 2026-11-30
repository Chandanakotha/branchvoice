import { loadSnapshot } from "@/server/data";
import { route } from "@/server/http";

export const dynamic = "force-dynamic";

/** What the visitor's phone loads after scanning. Contains no owner details. */
export const GET = route<{ id: string }>(async (req, { id }) => ({
  config: await loadSnapshot(req, id, new URL(req.url).searchParams.get("preview") === "1"),
}));

import { networkInterfaces } from "node:os";
import { publicBaseUrl } from "@/server/email";
import { currentUser } from "@/server/auth";
import { route } from "@/server/http";

export const dynamic = "force-dynamic";

/** Addresses a QR code could point to, so a phone can actually open it. */
export const GET = route(async (req) => {
  const host = req.headers.get("host") ?? "";
  // Network addresses are only shown on the server's own computer or to email-verified creators.
  const trusted = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host) || (await currentUser(req))?.method === "email";
  const port = host.match(/:(\d+)$/)?.[1] ?? "";
  // Inside a container the only addresses visible are private to Docker, which phones cannot reach.
  const lan = !trusted || process.env.IN_CONTAINER === "1" ? [] : Object.entries(networkInterfaces())
    .filter(([name]) => !/vethernet|virtualbox|vmware|wsl|docker|loopback|^br-|^veth/i.test(name))
    .flatMap(([, list]) => list ?? [])
    .filter((a) => a.family === "IPv4" && !a.internal && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address))
    .sort((a, b) => Number(b.address.startsWith("192.168.")) - Number(a.address.startsWith("192.168.")))
    .map((a) => `http://${a.address}${port ? `:${port}` : ""}`);
  return { publicBaseUrl: publicBaseUrl(), lanUrls: lan };
});

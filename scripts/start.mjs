/**
 * Production start, used by `npm start` and by Docker: runs the Next.js standalone server.
 * It also records each caller's real network address for rate limiting.
 */
import { existsSync } from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const inImage = existsSync(path.join(here, "server.js")); // Docker keeps this file beside server.js
const root = inImage ? here : path.dirname(here);
const server = inImage ? path.join(root, "server.js") : path.join(root, ".next", "standalone", "server.js");

if (!existsSync(server)) {
  console.error("No production build found. Run `npm run build` first.");
  process.exit(1);
}

for (const file of [".env.local", ".env"]) {
  const p = path.join(root, file);
  if (existsSync(p)) process.loadEnvFile(p); // values already in the environment win
}

// The standalone server changes directory, so the data folder must be an absolute path.
process.env.BRANCHVOICE_DATA_DIR = path.resolve(root, process.env.BRANCHVOICE_DATA_DIR || "data");
process.env.NODE_ENV = "production";
process.env.PORT ||= "3000";
// HOSTNAME is often already set to the machine's name, so the bind address has its own setting.
process.env.HOSTNAME = process.env.BIND_ADDRESS || "0.0.0.0";

const emit = http.Server.prototype.emit;
http.Server.prototype.emit = function (event, req, ...rest) {
  // Always overwritten, so a client cannot supply its own address.
  if (event === "request" || event === "upgrade") req.headers["x-bv-client-ip"] = req.socket.remoteAddress ?? "unknown";
  return emit.call(this, event, req, ...rest);
};

console.log(`BranchVoice: http://localhost:${process.env.PORT}  (data: ${process.env.BRANCHVOICE_DATA_DIR})`);
await import(pathToFileURL(server).href);

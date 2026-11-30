/** The standalone server does not include static files; copy them next to it. */
import { cpSync, existsSync, rmSync } from "node:fs";

const out = ".next/standalone";
if (!existsSync(`${out}/server.js`)) throw new Error(`${out}/server.js was not produced by the build.`);
cpSync(".next/static", `${out}/.next/static`, { recursive: true });
cpSync("public", `${out}/public`, { recursive: true });
// Secrets and saved data are read from the project folder or the environment, never from the build output.
for (const f of [".env", ".env.local", ".env.production", "data", "docs", "tests"]) rmSync(`${out}/${f}`, { recursive: true, force: true });

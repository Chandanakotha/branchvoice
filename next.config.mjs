import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  // A self-contained server, run by scripts/start.mjs both locally and in Docker.
  output: "standalone",
  outputFileTracingRoot: root,
  reactStrictMode: true,
  poweredByHeader: false,
  eslint: { ignoreDuringBuilds: true }, // run separately with `npm run lint`
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          // Allow this origin to use the camera (QR scan) and microphone (voice), and nothing else.
          { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(), payment=()" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Sign-in links and scanner ids are never sent to other sites.
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;

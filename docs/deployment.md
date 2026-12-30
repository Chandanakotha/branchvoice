# Deploying BranchVoice

The live site runs on Render: https://branchvoice.onrender.com. These are the steps to host your own copy.

## What the host must provide

- One always-on container or Node.js server (not serverless, not multiple instances).
- A **persistent disk** mounted at the data folder.
- **HTTPS** on a stable address. Phones block the microphone without it.

Do not print QR codes that point to a temporary tunnel or preview address. The address is inside the code.

## Option A: any Linux server with Docker (full control)

1. Point a domain, for example `help.example.com`, at the server.
2. Clone the repository there and create `.env` next to `docker-compose.yml`:

   ```env
   PUBLIC_BASE_URL=https://help.example.com
   TRUST_PROXY=1
   ```

3. Start it:

   ```bash
   docker compose up --build -d
   ```

4. Put an HTTPS reverse proxy in front. With Caddy, the whole configuration is:

   ```
   help.example.com {
       reverse_proxy localhost:3000
   }
   ```

5. Close port 3000 to the internet so that only the proxy can reach it. Required when `TRUST_PROXY=1`. One way is to change the compose port line to `"127.0.0.1:3000:3000"`.

## Option B: a managed container host (Render, Railway, Fly.io and similar)

1. Create a service from the GitHub repository, built with the `Dockerfile`.
2. Add a persistent volume mounted at `/app/data`. Check that the plan you choose includes persistent disks.
3. The container runs as user ID `1001`; the volume must be writable by it. If `/api/health` returns 503, this is the first thing to check.
4. Set `PUBLIC_BASE_URL` to the service's https address and `TRUST_PROXY=1`.
5. Set the health check path to `/api/health` and the port to `3000`.
6. Run exactly one instance.

## Email sign-in and recovery (recommended before real use)

1. Create a [Resend](https://resend.com) account and verify your sending domain.
2. Set `RESEND_API_KEY`, `EMAIL_FROM` (an address on that domain) and `PUBLIC_BASE_URL`.
3. Optionally set `DEMO_MODE=false` so that only verified email accounts can create scanners. For a hackathon judging link, leave demo mode on.

## Optional AI mode

Set `OPENAI_API_KEY` (and `OPENAI_MODEL` if you like). Review the `CHAT_LIMIT_*` values and set a spending limit with the provider.

## After deploying, check

- [ ] `https://YOUR-ADDRESS/api/health` returns `{"ok":true}`.
- [ ] The dashboard loads and the sample QR points to your https address.
- [ ] On an Android phone (Chrome) and an iPhone (Safari): scan the sample QR, allow the microphone, complete the savings account journey by voice.
- [ ] Create a scanner, publish it, restart the service, and confirm it is still there.
- [ ] If email is set up: sign in and use **Forgot QR?** with a real address.
- [ ] Response headers include `Strict-Transport-Security` and `Content-Security-Policy`.

## Backups

Copy the data folder (`db.json` and `uploads/`) regularly. It contains owner email addresses and uploaded files. With Docker:

```bash
docker compose cp branchvoice:/app/data ./backup-$(date +%F)
```

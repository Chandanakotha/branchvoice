# BranchVoice

**Scan a QR code at a bank branch, then speak.** BranchVoice tells visitors what to bring, how to fill the form and which counter to go to, in **English, తెలుగు or हिन्दी**, or a mix with English. Nobody has to choose a language first.

A branch enters its services, forms, documents and counter photos, publishes them, and prints its own QR code.

> Hackathon prototype for Scaler × Wispr Flow, Build for Bharat. Not affiliated with or endorsed by any bank. It holds no official bank data: the built-in sample bank is fictional.

## Run it (no API keys needed)

With Docker:

```bash
docker compose up --build      # then open http://localhost:3000
```

With Node.js 20.12 or newer:

```bash
npm install
npm run build
npm start                      # http://localhost:3000
```

While developing: `npm run dev`.

## The core voice journey (2 minutes)

Use Chrome or Edge on `http://localhost:3000` and allow the microphone.

1. On the dashboard, press **Start visitor demo**, then **Start**.
2. Tap **Speak** and say **“I want to open a savings account”**.
3. Say **“next”** to hear the documents, **“next”** for the blank and filled forms, **“next”** to go through the fields.
4. Say **“which counter should I go to?”** to see the counter picture and directions.
5. Switch just by speaking: **“mujhe documents kya lana hai”**, or **“naaku bank account open cheyyali”**.
6. Try **“repeat”**, **“simpler”**, **“back”**, **“talk to staff”**.

Everything can also be typed or tapped.

## Create your own scanner

1. Press **Create New Scanner** and **Start a demo workspace**. Save the recovery key.
2. Follow the six steps: Bank → Branch → Services → Forms & documents → Counters & photos → Review.
3. The Review step lists anything missing. **Create Branch Scanner** stays disabled until every item is complete. Tip: switch off the services you don't need.
4. Test, download, print or copy the branch's QR code. Editing later keeps the same code.

## How it works

| Area | Behaviour |
|---|---|
| **Bank profile** | Services, forms, documents and instructions shared by a bank's branches. A branch can override any service. |
| **Publishing rules** | Branch and owner details; at least one service; form name, blank and filled samples where a form is needed; documents listed or marked not required; instructions; content marked as checked; a counter for every service; a description, photo and directions for every section in use. Enforced by the server. Empty sections are never shown. |
| **Draft and publish** | Visitors see changes only after **Publish changes**. A bank-profile change reaches each branch when it is next published. |
| **Visitor assistant** | A deterministic state machine (`src/lib/engine.ts`) that answers only from that scanner's published configuration. Anything missing is reported as not configured, and the visitor is sent to staff. |
| **Voice** | Browser Web Speech API for recognition and speech. The most natural voice installed for each language is chosen (`src/lib/voice.ts`), with fallback to the next one. Text, buttons, replay, stop and retry at every step. |
| **Languages** | Detected from each thing the visitor says (see below). Assistant wording is in English, Telugu, Hindi, Telugu-English and Hindi-English. Unchanged built-in example content is translated; in mixed replies its names stay in English. A creator's own text is shown as entered. |
| **AI mode (optional)** | With `OPENAI_API_KEY`, questions the built-in engine cannot answer go to a model that is given only this branch's configuration. If it fails, the built-in answer is used. |

## Language detection

**What the browser can do.** Web Speech recognition must be told one language (`en-IN`, `te-IN` or `hi-IN`) before the visitor speaks. It does not detect the language or report one.

**What BranchVoice does.** `src/lib/language.ts` reads the transcript and decides from word lists that cover each language in Latin, Telugu and Devanagari script. The microphone then listens in that language next time (shown under the Speak button). The transcript itself is never rewritten.

- Banking words (account, passbook, KYC, counter…) do not count as mixing. “Mujhe bank account kholna hai” gets Hindi; “naaku bank account open cheyyali” gets Telugu-English.
- Short replies such as “next” or “KYC update” keep the current language.
- If speech is low-confidence, ambiguous or makes no sense, the visitor is asked to say it again. In automatic mode the microphone then tries another language.
- The globe button is an optional override. A chosen language stays until **Automatic** is chosen again.
- Replies are in native script with English words in Latin letters, including to visitors who type in Latin letters. Wholly English sentences are read by an English voice; mixed sentences by the Telugu or Hindi voice.

**What was tested** (November 2026, Chrome 158 on Windows, synthesised speech from one text-to-speech service, not real people):

| Spoken | `en-IN` | `hi-IN` | `te-IN` |
|---|---|---|---|
| English | Correct | Usable, written in Devanagari | Usable, written in Telugu script; sometimes drops words |
| Hindi | Usable, in Latin letters | Correct | Rough, in Telugu script |
| Hindi-English | Usable, in Latin letters | Correct | Rough, in Telugu script |
| Telugu, short | Usable, in Latin letters | Rough | Correct |
| Telugu, longer sentence | Poor: words wrong or dropped | Poor: words wrong | Mostly correct |
| Telugu-English | Usually usable; once lost the Telugu half | Usually usable | Mostly correct |

So the first sentence after a language change can be misheard, most often long Telugu while the microphone is in English. Recognition runs continuously with a pause timer, because single-utterance mode dropped mixed sentences in testing.

**Not tested:** real speakers, accents, branch noise, phones, Android or Safari recognition behaviour, and how the Telugu or Hindi voices sound. Do not treat any language as fully supported until it has been tried on the target devices. The word lists are small, so unusual phrasing may be missed.

## Accounts, privacy and security

- **Demo workspace:** a random, private account with no email. It is *simulated* sign-in: it proves no identity and cannot reach anything owned by an email account. A recovery key (stored only as a hash) reopens it.
- **Email accounts:** a one-time code or link sent by email, never shown by the app. Disabled, with a setup message, until `RESEND_API_KEY`, `EMAIL_FROM` and `PUBLIC_BASE_URL` are set.
- **Secrets in conversation:** common OTP, PIN, password, CVV and long account or card number patterns are masked before text is displayed in the history, saved in the browser, or sent to the server's AI route, which masks again. **This cannot recognise every possible secret.** Speech recognition is done by the browser, whose vendor may process the audio before the app sees any text.
- **Limits:** rate limits on AI chat (per visit, account, address and server), sign-in, demo workspaces and uploads; per-account storage quota; uploads checked by content.
- **Headers:** nonce-based Content Security Policy, frame protection, `nosniff`, referrer and permissions policies, HSTS over HTTPS, HttpOnly SameSite cookies (Secure over HTTPS).

## Settings

All optional; see [.env.example](.env.example). The main ones:

| Variable | Purpose |
|---|---|
| `PUBLIC_BASE_URL` | Public https address, used in QR codes and emails |
| `BRANCHVOICE_DATA_DIR` | Storage folder (default `./data`) |
| `RESEND_API_KEY`, `EMAIL_FROM` | Email sign-in and recovery |
| `DEMO_MODE` | `false` switches demo workspaces off |
| `OPENAI_API_KEY`, `OPENAI_MODEL` | Optional AI mode |
| `TRUST_PROXY` | `1` behind a reverse proxy, so limits see the real caller |
| `UPLOAD_QUOTA_MB`, `CHAT_LIMIT_*` | Quota and rate limits |

## Tests

```bash
npm run lint
npm run typecheck
npm test                       # conversation, privacy, publishing rules, language detection, voices, limits, QR
npm run build && npm run test:api   # the running server: ownership, publishing, uploads, headers, email and AI (local stand-ins)
```

Automated tests do not exercise a real microphone, a real phone camera, a real email service or a real AI provider.

## Limitations

- **Storage** is a JSON file and an uploads folder: one server with a persistent disk. Not suitable for serverless hosting or several instances. Rate limits are held in memory and reset on restart.
- **Phones** need HTTPS for the microphone and camera. Over a plain `http://` network address, visitors can type and listen but not speak.
- **Speech** recognition and Telugu or Hindi voices depend on the browser and device. Firefox has no voice input. Language detection has the limits described above.
- Without AI mode the assistant understands keywords and common phrasings, not any sentence.
- **Telugu and Hindi wording, including the mixed forms, still needs review by native speakers.**
- A demo workspace without its recovery key cannot be recovered.

## Documents

- [Deployment guide](docs/DEPLOYMENT.md)
- [Demo video script](docs/DEMO_SCRIPT.md)
- [Pitch deck (PDF)](docs/BranchVoice-Pitch-Deck.pdf) — source in `docs/pitch/deck.html`

## Layout

```
src/app/            screens and API routes
src/components/     creator wizard and visitor assistant
src/lib/            types, publishing rules, conversation engine, language understanding, redaction
src/server/         accounts, storage, uploads, rate limits, input checks
src/middleware.ts   security headers
scripts/            production start and post-build steps
tests/              engine, security and API tests
```

Next.js 15, React 19, TypeScript, Tailwind CSS, Web Speech API, `qrcode`, `jsQR`. No database server.

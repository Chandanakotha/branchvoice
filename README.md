# BranchVoice

[![Tests](https://github.com/Chandanakotha/branchvoice/actions/workflows/tests.yml/badge.svg)](https://github.com/Chandanakotha/branchvoice/actions/workflows/tests.yml)

**Scan a QR code at a bank branch, then speak.** BranchVoice tells visitors what to bring, how to fill the form and which counter to visit, in **English, తెలుగు or हिन्दी**. They can mix languages, and never have to choose one first.

**[Open the live site](https://branchvoice.onrender.com)** and press **Start visitor demo**. No sign-up needed. The first load can take a minute if the server is asleep.

> A hackathon prototype for Scaler × Wispr Flow, Build for Bharat. It is not linked to any bank, and the sample bank is fictional.

| Speak | Fill the form | Find the counter |
| --- | --- | --- |
| ![Voice conversation](docs/images/language.png) | ![Form help](docs/images/form.png) | ![Counter directions](docs/images/counter.png) |

## Highlights

- **No language menu.** The app detects the language from each sentence, including mixed ones such as "naaku bank account open cheyyali".
- **No invented answers.** Replies come only from what the branch has published. If something is missing, the visitor is sent to staff.
- **Easy for branches.** Staff enter their services, documents and counters in six steps, then print a QR code. Later edits keep the same code.
- **Careful with private data.** Common OTP, PIN, password and card number patterns are masked before text is shown or saved.
- **132 automated tests** for the conversation, languages, voices, privacy, access rules and API.

## Built with

TypeScript, Next.js 15, React 19, Tailwind CSS, Web Speech API and Docker

## Run it

No API keys are needed. Use Chrome or Edge.

```bash
git clone https://github.com/Chandanakotha/branchvoice.git
cd branchvoice
npm install
npm run build
npm start
```

Or with Docker: `docker compose up --build`

Open http://localhost:3000, press **Start visitor demo**, then try saying:

1. "I want to open a savings account"
2. "Next", to hear the documents and then the form
3. "Which counter should I go to?"
4. "Mujhe documents kya lana hai", to switch to Hindi

You can also type or tap everything.

## How it works

1. **Listen.** The browser turns speech into text. It must be told one language in advance, so BranchVoice uses the last language it detected.
2. **Detect the language.** Word lists for each language, in Latin, Telugu and Devanagari script, decide the reply language. Banking words such as "account" do not count.
3. **Decide the next step.** A state machine moves through service, documents, form and counter. The same input always gives the same answer.
4. **Reply.** The answer is shown and spoken with the best voice on the device.

**Why not only an LLM?** A wrong answer at a bank is costly. The rules handle known questions. An optional AI mode (`OPENAI_API_KEY`) answers the rest, and receives only this branch's details.

## Tests

```bash
npm run lint && npm run typecheck
npm test                              # conversation, privacy, voices, languages
npm run build && npm run test:api     # the running server
```

## Folders

```
src/app/          pages and API routes
src/components/   setup steps and visitor assistant
src/lib/          conversation, language detection, privacy rules
src/server/       accounts, storage, uploads, limits
tests/            automated tests
docs/             deployment guide, pitch deck, screenshots
```

## Limits

- Voice quality depends on the browser and device. Firefox has no voice input, and phones need HTTPS for the microphone.
- Speech was tested with generated voices, not yet with real visitors. Long Telugu sentences can be misheard while the microphone is set to English.
- The Telugu and Hindi wording still needs a review by native speakers.
- Data is kept in files on one server, which suits a prototype but not many branches.

## Next steps

- Test with real speakers in a noisy branch
- Move the data to PostgreSQL

More: [deployment guide](docs/deployment.md), [settings](.env.example), [pitch deck](docs/pitch-deck.pdf)

## Author

**Chandana Kotha** | [Portfolio](https://chandanakotha.vercel.app)

# BranchVoice demo video — target 2:40 (limit 3:00)

## Before recording (15 minutes)

1. Run `npm run build` then `npm start`. Record in **Chrome on the laptop** at `http://localhost:3000` (the microphone works on localhost). Use a quiet room and headphones off, so the replies are recorded.
2. Make the window narrow for the visitor part: DevTools → device toolbar → about 400 × 800.
3. Open the sample scanner once, allow the microphone, and rehearse every spoken line below. Then press **Restart**.
4. For the creator part, prepare one scanner in advance: demo workspace → new bank → branch details → keep two services → give Counter 1 a photo, description, directions and both services → mark checked → **do not press Create yet**.
5. Phone shot: scanning works over your network address, but **voice on the phone needs an https deployment**. Without one, show the phone only opening the page, and record voice on the laptop. Say so honestly if asked.
6. Screen-record with microphone and system audio.

## Script

| Time | Do on screen | Say (narration) |
|---|---|---|
| 0:00–0:15 | Title slide of the deck | “At a bank branch, many people don't know which counter to go to, what to bring, or how to fill the form. BranchVoice answers that by voice, in their own language.” |
| 0:15–0:28 | Dashboard; point at the sample card | “Each branch gets its own assistant and QR code. This sample bank is fictional.” |
| 0:28–0:40 | Phone camera scans the sample QR; page opens | “A visitor scans the code. No app to install, and it already knows which branch they are in.” |
| 0:40–0:52 | Laptop: **Test Scanner** → **Start** → mic → say **“English”** | “It asks for a language: English, Telugu or Hindi.” |
| 0:52–1:08 | Mic → **“I want to open a savings account”** | Let the app's reply play. |
| 1:08–1:22 | Mic → **“next”**; tick one document; mic → **“I don't have a PAN card”**, then **“continue”** | “I can ask a side question. It only says what this branch configured, otherwise it sends me to staff.” |
| 1:22–1:40 | Mic → **“next”**; tap **Filled sample**, then **Side by side**; mic → **“next”** | “I see the blank form and a made-up filled sample, then each box explained one at a time.” |
| 1:40–1:55 | Mic → **“which counter should I go to?”**; scroll to the picture | “Then it shows the counter and how to find it.” |
| 1:55–2:08 | Mic → **“Hindi mein bolo”**, then **“documents kya chahiye”** | “I can switch language midway without losing my place.” |
| 2:08–2:16 | Mic → **“English”**, then type **my OTP is 482913** | “If someone shares a private code, it is hidden and they are warned.” |
| 2:16–2:34 | Creator window: Review step of the prepared scanner; remove the photo to show the red item, add it back; press **Create Branch Scanner**; show QR | “Branches can't publish half-finished information. Every service needs its documents, instructions and a counter with a photo. Once complete, the branch downloads its QR.” |
| 2:34–2:42 | Edit working hours → **Publish changes** | “Editing later keeps the same QR code.” |
| 2:42–2:50 | Closing: dashboard or final slide | “BranchVoice: walk into your branch knowing what to bring and where to go.” |

## If something goes wrong

- Speech misheard: say it again, or type it. That also shows the text path.
- No Telugu or Hindi voice on the computer: the text still appears; say “the reply is shown as text on this device”.
- Over 2:55: drop the OTP line first, then the editing line.

## Rules

- Show only what you actually see working while recording.
- Don't describe AI mode, email sign-in or a live deployment unless you have set them up and tested them.
- Upload to YouTube as **Public** or **Unlisted**, then open the link in a private window to check it.

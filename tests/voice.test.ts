/** Voice selection and speech preparation. Run: npm test */
import assert from "node:assert/strict";
import { rankVoices, speechText, splitForSpeech, type VoiceLike } from "../src/lib/voice";

let passed = 0;
const test = (name: string, fn: () => void) => {
  try { fn(); passed++; console.log(`  ✓ ${name}`); }
  catch (e) { console.error(`  ✗ ${name}\n    ${(e as Error).message}`); process.exitCode = 1; }
};

const v = (name: string, lang: string, extra: Partial<VoiceLike> = {}): VoiceLike => ({ name, lang, voiceURI: name, localService: true, ...extra });
const voices = [
  v("Microsoft David - English (United States)", "en-US", { default: true }),
  v("Microsoft Heera - English (India)", "en-IN"),
  v("Google UK English Female", "en-GB", { localService: false }),
  v("Microsoft Neerja Online (Natural) - English (India)", "en-IN", { localService: false }),
  v("Zarvox", "en-US"),
  v("eSpeak Hindi", "hi-IN"),
  v("Google हिन्दी", "hi_IN", { localService: false }),
];
const names = (lang: string) => rankVoices(voices, lang).map((x) => x.name);

console.log("Voice");
test("a natural Indian English voice is preferred", () => {
  assert.match(names("en-IN")[0], /Neerja/);
  assert.equal(names("en-IN").at(-1), "Zarvox");
});
test("without it, the next best voice is used", () => {
  assert.equal(rankVoices(voices.filter((x) => !/Neerja/.test(x.name)), "en-IN")[0].name, "Google UK English Female");
});
test("Hindi prefers a better voice over a robotic one, and accepts hi_IN", () => {
  assert.deepEqual(names("hi-IN"), ["Google हिन्दी", "eSpeak Hindi"]);
});
test("no voice is offered for a language the device cannot speak", () => {
  assert.deepEqual(names("te-IN"), []);
});
test("awkward marks are rewritten for speech", () => {
  assert.equal(speechText("Passbook; PAN card — original. New ATM/debit card.", "en-IN"), "Passbook. PAN card, original. New ATM debit card.");
  assert.equal(speechText("The sample shows XXXX XXXX 1234.", "en-IN"), "The sample shows a number ending in 1234.");
  assert.match(speechText("नमूने में XXXX XXXX 1234 लिखा है।", "hi-IN"), /1234 पर खत्म/);
});
test("sentences are spoken one at a time, with a longer pause after a question", () => {
  const parts = splitForSpeech("Hello. Is that right? The sample shows R. Kumar. बताइए। ठीक है।");
  assert.deepEqual(parts.map((p) => p.text), ["Hello.", "Is that right?", "The sample shows R. Kumar.", "बताइए।", "ठीक है।"]);
  assert.ok(parts[1].pause > parts[0].pause);
});
test("very long sentences are divided without losing words", () => {
  const long = `${"please bring your passbook and your identity proof, ".repeat(10)}thank you.`;
  const parts = splitForSpeech(long);
  assert.ok(parts.length > 1 && parts.every((p) => p.text.length <= 180));
  assert.equal(parts.map((p) => p.text).join(" "), long);
});

console.log(`\n${passed} passed${process.exitCode ? ", some FAILED" : ""}`);

/**
 * Automatic language detection and code-mixed replies. Run: npm test
 *
 * Lines marked "heard by en-IN / hi-IN / te-IN" are transcripts returned by Chrome 158's speech
 * recognition (continuous mode) in November 2026, for synthesised speech, not a real speaker.
 * These tests check what the app does with a transcript. They do not test the recogniser.
 */
import assert from "node:assert/strict";
import { initialState, step } from "../src/lib/engine";
import { ctxFor, M, renderAll } from "../src/lib/messages";
import { detectStyle, deviceLang, listenLang } from "../src/lib/language";
import { joinSegments } from "../src/lib/transcript";
import { planSpeech } from "../src/lib/voice";
import { SAMPLE_SNAPSHOT as SAMPLE } from "../src/lib/sample";
import type { EngineInput, Lang, SessionState, Snapshot } from "../src/lib/types";

let passed = 0;
const test = (name: string, fn: () => void) => {
  try { fn(); passed++; console.log(`  ✓ ${name}`); }
  catch (e) { console.error(`  ✗ ${name}\n    ${(e as Error).message}`); process.exitCode = 1; }
};

const TE = /[ఀ-౿]/;
const HI = /[ऀ-ॣ]/;

function hear(input: string | EngineInput, s: SessionState = initialState(SAMPLE), config: Snapshot = SAMPLE) {
  const res = step(config, s, typeof input === "string" ? { text: input, via: "voice" } : input);
  return { res, s: res.state, reply: renderAll(res.say, ctxFor(config, res.state)) };
}
const style = (t: string) => { const d = detectStyle(t); return d.lang && `${d.lang}${d.mixed ? "-mix" : ""}`; };
const each = (expected: string, said: string[]) => { for (const t of said) assert.equal(style(t), expected, t); };

console.log("English");
test("detected in Latin script and as written by the Hindi and Telugu recognisers", () => {
  each("en", [
    "Hi, I want to open a bank account",
    "hi I want to open a bank account", // en-IN
    "ही आई वांट टू ओपन ए बैंक अकाउंट", // hi-IN
    "హాయ్ ఐ వాంట్ టు ఓపెన్ ద బ్యాంక్ అకౌంట్", // te-IN
    "హాయ్ ఐ వాంట్ ఓపెన్", // te-IN, words dropped
    "where do I update my KYC", "what documents do I need", "I want a cheque book",
  ]);
});
test("'Hi, I want to open a bank account' is answered in English", () => {
  const r = hear("Hi, I want to open a bank account");
  assert.equal(r.s.lang, "en"); assert.equal(r.s.serviceId, "sample-account_open");
  assert.match(r.reply, /I can help with New savings account opening/); assert.doesNotMatch(r.reply, TE); assert.doesNotMatch(r.reply, HI);
});

console.log("Telugu");
test("detected in Telugu script, Latin letters and Devanagari", () => {
  each("te", [
    "నాకు పాస్‌బుక్ కావాలి", "నాకు పాస్ బుక్ కావాలి", // te-IN
    "Naaku passbook kavali", "Naaku passbook Kavali", // en-IN
    "नाक पासबुक कव्वाली", // hi-IN
    "నేను కొత్త కథ తెరవాలి ఏం తీసుకురావాలి", // te-IN
    "Nenu Kotha Katha thiruvali", // en-IN, words dropped
    "नेनु कोठा कथा थेरावली एम्थी सुकुरावली", // hi-IN
  ]);
});
test("'Naaku passbook kavali' is answered in Telugu, and asks which passbook service", () => {
  const r = hear("Naaku passbook kavali");
  assert.deepEqual([r.s.lang, r.s.mixed, r.s.detour?.kind], ["te", false, "choose"]);
  assert.match(r.reply, /మీకు ఏది కావాలి: పాస్‌బుక్ అప్‌డేట్ లేదా కొత్త పాస్‌బుక్ అభ్యర్థన/);
});

console.log("Hindi");
test("detected in Devanagari, Latin letters and Telugu script", () => {
  each("hi", [
    "मुझे बैंक अकाउंट खोलना है", "मुझे पासबुक चाहिए", // hi-IN
    "Mujhe bank account kholna hai", "Mujhe passbook chahie", "Mujhe passbook chahiye", // en-IN
    "ముజే బ్యాంక్ అకౌంట్ కోల్నా హే", "ముజే పాస్ బుక్ చాహియే", // te-IN
  ]);
});
test("'Mujhe bank account kholna hai' is answered in Hindi", () => {
  for (const said of ["Mujhe bank account kholna hai", "मुझे बैंक अकाउंट खोलना है", "ముజే బ్యాంక్ అకౌంట్ కోల్నా హే"]) {
    const r = hear(said);
    assert.deepEqual([r.s.lang, r.s.mixed, r.s.serviceId], ["hi", false, "sample-account_open"], said);
    assert.match(r.reply, /नया बचत खाता खोलने में मदद करते हैं/, said);
  }
});
test("'Mujhe passbook chahiye' is answered in Hindi", () => {
  const r = hear("Mujhe passbook chahiye");
  assert.equal(r.s.lang, "hi"); assert.match(r.reply, /आप कौन-सा चाहते हैं: पासबुक अपडेट या नई पासबुक का अनुरोध/);
});

console.log("Telugu mixed with English");
test("detected across all three recognisers", () => {
  each("te-mix", [
    "Hi, naaku bank account open cheyyali",
    "hi Naku bank account open cheyali", // en-IN
    "ही नक बैंक अकाउंट ओपन चेयली", // hi-IN
    "హాయ్ నాకు బ్యాంక్ అకౌంట్ ఓపెన్ చేయాలి", // te-IN
    "केवाईसी अपडेट चेयली काउंटर इक्कड़ा उंडी", // hi-IN
    "కీ వాయిస్ ఈ అప్డేట్ ఎక్కడ చేయాలి? కౌంట్ ఎక్కడ ఉంది", // te-IN
  ]);
});
test("'Hi, naaku bank account open cheyyali' is answered in Telugu mixed with English", () => {
  const r = hear("Hi, naaku bank account open cheyyali");
  assert.deepEqual([r.s.lang, r.s.mixed, r.s.serviceId], ["te", true, "sample-account_open"]);
  assert.match(r.reply, /Sure, New savings account opening కి help చేస్తాను/);
  assert.match(r.reply, /Next అని చెప్పండి, ఏ documents తేవాలో/);
});
test("the whole journey stays mixed, with document and counter names in English", () => {
  let { s } = hear("Hi, naaku bank account open cheyyali");
  const docs = hear("next", s); s = docs.s;
  assert.deepEqual([s.lang, s.mixed, s.step], ["te", true, "documents"]);
  assert.match(docs.reply, /ఈ documents తీసుకురండి: Identity proof/); assert.match(docs.reply, /PAN card or the accepted alternative/);
  const where = hear("counter ekkada undi", s);
  assert.match(where.reply, /Counter 1 కి వెళ్ళండి/);
});

console.log("Hindi mixed with English");
test("detected across all three recognisers", () => {
  each("hi-mix", [
    "Mujhe account open karna hai please help kijiye", // en-IN
    "मुझे अकाउंट ओपन करना है प्लीज हेल्प कीजिए", // hi-IN
    "ముజీ అకౌంట్ ఓపెన్ కర్నాహే ప్లీజ్ హెల్ప్ కేజీ", // te-IN
    "mujhe KYC update karna hai",
  ]);
});
test("a Hinglish request is answered in Hinglish", () => {
  const r = hear("Mujhe bank account open karna hai");
  assert.deepEqual([r.s.lang, r.s.mixed], ["hi", true]);
  assert.match(r.reply, /Sure, New savings account opening में help करता हूँ/); assert.match(r.reply, /documents लाने हैं/);
});
test("banking terms alone do not turn Hindi or Telugu into a mix", () => {
  each("hi", ["mujhe ATM card chahiye", "मुझे नया पासबुक चाहिए"]);
  each("te", ["naaku ATM card kavali", "నాకు KYC ఫారం కావాలి"]);
});

console.log("Switching during a conversation");
test("English → Telugu → Hindi → English, keeping the visitor's place", () => {
  let { s } = hear("I want to open a savings account");
  s = hear("next", s).s;
  for (const [said, lang, mixed] of [
    ["documents ఏం కావాలి", "te", false], ["मुझे कौन से documents लाने हैं", "hi", false], ["what documents do I need", "en", false],
  ] as const) {
    const r = hear(said, s); s = r.s;
    assert.deepEqual([s.lang, s.mixed, s.step, s.serviceId], [lang, mixed, "documents", "sample-account_open"], said);
  }
});
test("short replies and lone banking terms keep the conversation's language", () => {
  let { s } = hear("Naaku passbook kavali");
  for (const said of ["next", "ok", "yes", "passbook update", "thank you", "go back", "नेक्स्ट"]) {
    assert.equal(hear(said, s).s.lang, "te", said);
  }
  s = hear("Hi, naaku bank account open cheyyali").s;
  for (const said of ["next", "avunu", "documents ekkada"]) assert.equal(hear(said, s).s.mixed, true, said);
});
test("one stray word in a long English sentence does not change the language", () => {
  assert.equal(style("I want to open a savings account, haan"), "en");
});
test("repeat says the last answer again, in the language now in use", () => {
  const { s } = hear("I want to update my KYC");
  const r = hear("फिर से repeat कीजिए", s);
  assert.equal(r.s.lang, "hi"); assert.match(r.reply, /KYC update में help/);
});

test("a Hindi word ending in ना is not heard as 'no'", () => {
  const { s } = hear("मुझे बैंक अकाउंट खोलना है");
  const r = hear("मुझे बैंक अकाउंट खोलना है", s);
  assert.equal(r.res.say[0].k, "already");
  assert.equal(hear("ना", { ...s, pendingRestart: true }).res.say[0].k, "restart_cancel");
});

console.log("Unclear speech");
test("nothing recognisable at the start: ask again in all three languages, guess nothing", () => {
  const r = hear("banana umbrella");
  assert.deepEqual([r.s.lang, r.s.stage, r.s.serviceId], [null, "need", null]);
  assert.match(r.reply, /Please say it once more/); assert.match(r.reply, TE); assert.match(r.reply, HI);
});
test("low recogniser confidence is never acted on", () => {
  const r = hear({ text: "I want to open a savings account", via: "voice", confidence: 0.2, heardAs: "en" });
  assert.deepEqual([r.s.lang, r.s.serviceId, r.res.say[0].k], [null, null, "say_again"]);
});
test("Telugu and Hindi evidence in equal measure: ask again", () => {
  assert.ok(detectStyle("mujhe kavali").conflict);
  assert.equal(hear("mujhe kavali").res.say[0].k, "say_again");
});
test("misheard speech is not passed to the AI service", () => {
  const r = hear("high neck umbrella zebra", { ...initialState(SAMPLE), lang: "en" });
  assert.equal(r.res.unknown, undefined); assert.match(r.reply, /say it (once more|again)/);
});
test("a sentence garbled by another language's recogniser is asked again, in the right language", () => {
  // Spoken in Telugu, heard by hi-IN: "కథ" (story) came out instead of "ఖాతా" (account).
  const r = hear({ text: "नेनु कोठा कथा थेरावली एम्थी सुकुरावली", via: "voice", heardAs: "hi" });
  assert.deepEqual([r.res.say[0].k, r.res.unknown, r.s.serviceId, listenLang(r.s)], ["say_again", undefined, null, "te"]);
  assert.match(r.reply, /ఇంకోసారి చెప్పండి/);
  // Said again, now heard by te-IN, it is understood well enough to reply in Telugu.
  assert.equal(hear({ text: "నేను కొత్త ఖాతా తెరవాలి", via: "voice", heardAs: "te" }, r.s).s.serviceId, "sample-account_open");
});
test("a clear question outside the configuration is still answered honestly", () => {
  const r = hear("can my grandson come along with me tomorrow", hear("I want to update my KYC").s);
  assert.ok(r.res.unknown); assert.match(r.reply, /don't have that information/);
});
test("the visitor's words are left exactly as recognised", () => {
  const input: EngineInput = { text: "Hi, naaku bank account open cheyyali", via: "voice" };
  hear(input);
  assert.equal(input.text, "Hi, naaku bank account open cheyyali");
});

console.log("Microphone language");
test("starts with the device's language, then follows the conversation", () => {
  assert.equal(deviceLang(["te-IN", "en-US"]), "te"); assert.equal(deviceLang(["fr-FR", "hi"]), "hi"); assert.equal(deviceLang(["fr"]), "en");
  assert.equal(listenLang(initialState(SAMPLE), "hi"), "hi");
  assert.equal(listenLang(hear("Naaku passbook kavali").s), "te");
});
test("after speech it could not understand, the next recogniser is tried, in turn", () => {
  let s = initialState(SAMPLE);
  const tried: Lang[] = [];
  for (let i = 0; i < 3; i++) {
    s = hear({ text: "zzz qqq", via: "voice", heardAs: listenLang(s) }, s).s;
    tried.push(listenLang(s));
  }
  assert.deepEqual(tried, ["te", "hi", "en"]);
  assert.equal(listenLang(hear("Mujhe passbook chahiye", { ...s, listen: "te" }).s), "hi", "cleared once understood");
});
test("the microphone stays put when the words confirm its language, however many requests are missed", () => {
  let s = hear("I want to update my KYC").s;
  for (let i = 0; i < 3; i++) s = hear({ text: "నేను కొత్త కథ చూడాలి ఎలా", via: "voice", heardAs: "te" }, { ...s, lang: "te" }).s;
  assert.equal(listenLang(s), "te");
});
test("typing something unclear does not change the microphone", () => {
  assert.equal(hear({ text: "zzz qqq", via: "text" }).s.listen, null);
});

console.log("Optional manual choice");
test("a chosen language stays, until Automatic is chosen again", () => {
  let { s } = hear({ action: "lang:te", via: "button" });
  assert.deepEqual([s.lang, s.langLocked, listenLang(s)], ["te", true, "te"]);
  s = hear("I want to open a savings account", s).s;
  assert.deepEqual([s.lang, s.serviceId], ["te", "sample-account_open"]);
  assert.equal(hear("zzz qqq", s).s.listen, null, "a locked microphone is not rotated");
  s = hear({ action: "lang:auto", via: "button" }, s).s;
  assert.equal(s.langLocked, false);
  assert.equal(hear("what documents do I need", s).s.lang, "en");
});
test("a chosen language still follows how much English is mixed in", () => {
  const { s } = hear({ action: "lang:hi", via: "button" });
  assert.equal(hear("mujhe account open karna hai", s).s.mixed, true);
});
test("a spoken request fixes the language; a language name alone only switches", () => {
  assert.equal(hear("Hindi mein bolo").s.langLocked, true);
  const named = hear("Telugu").s;
  assert.deepEqual([named.lang, named.langLocked], ["te", false]);
});
test("the language screen never blocks a request", () => {
  const open = hear({ action: "langPicker", via: "button" }).s;
  assert.equal(hear("I want to update my KYC", open).s.serviceId, "sample-kyc");
});

console.log("Branch ID");
test("the first thing said sets the language; spelled letters do not change it", () => {
  const strict: Snapshot = { ...SAMPLE, requireBranchId: true };
  const asked = hear("naaku passbook kavali", initialState(strict), strict);
  assert.equal(asked.s.lang, "te");
  const id = hear("డీ ఈ ఎం ఓ హెచ్ వై డీ 0 0 1", { ...asked.s, lang: "en", stage: "branchId" }, strict);
  assert.equal(id.s.lang, "en");
});

console.log("Replies and voices");
test("every mixed wording keeps English words in Latin letters", () => {
  for (const [key, e] of Object.entries(M)) {
    for (const [name, script] of [["teMix", TE], ["hiMix", HI]] as const) {
      const v = e[name];
      if (typeof v === "string") { assert.match(v, script, `${key}.${name}`); assert.match(v, /[A-Za-z]{2,}/, `${key}.${name}`); }
    }
  }
});
test("a Telugu or Hindi reply keeps one voice, even for its English sentences; other scripts get their own voice", () => {
  const langs = (t: string, l: Lang) => planSpeech(t, l).map((p) => p.lang);
  assert.deepEqual(langs("Sure, bank account కి help చేస్తాను. Carry the original documents and copies. ఇంకేమైనా help కావాలా?", "te"), ["te-IN", "te-IN", "te-IN"]);
  assert.deepEqual(langs("Sure. Staff आपकी direct help करेंगे। Thank you.", "hi"), ["hi-IN", "hi-IN", "hi-IN"]);
  assert.deepEqual(langs("Please say it once more. ఇంకోసారి చెప్పండి. एक बार फिर बोलिए।", "en"), ["en-IN", "te-IN", "hi-IN"]);
});
test("pieces of one sentence are joined, with repeats removed", () => {
  const seg = (confidence: number, ...alternatives: string[]) => ({ alternatives, confidence });
  assert.deepEqual(joinSegments([seg(0.9, "hi", "hey"), seg(0.8, " Naku bank account open cheyali")]),
    { text: "hi Naku bank account open cheyali", alternatives: ["hey Naku bank account open cheyali"], confidence: (0.9 * 2 + 0.8 * 30) / 32 });
  assert.equal(joinSegments([seg(0, "mujhe"), seg(0, "mujhe passbook"), seg(0, "mujhe passbook chahiye")]).text, "mujhe passbook chahiye");
  assert.deepEqual(joinSegments([]), { text: "", alternatives: [], confidence: 0 });
});

console.log(`\n${passed} passed${process.exitCode ? ", some FAILED" : ""}`);

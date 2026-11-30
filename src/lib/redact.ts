/**
 * Hides secrets and long personal numbers before a visitor's words are shown, saved or sent anywhere.
 * It recognises common patterns in English, Hindi and Telugu (typed or spoken digits). It cannot
 * recognise every way a secret might be written, so visitors are also told never to share one.
 */
export const REDACTED = "[REDACTED]";

const KEYWORDS = [
  /\b(?:o\.?\s?t\.?\s?p\.?|one[\s-]?time[\s-]?(?:password|pass\s?code|pin)|verification code|security code|secret code)(?![a-z])/i,
  /\b(?:pass\s?word|pass\s?code|pwd|cvv2?|cvc|[mt]-?pin)(?![a-z])/i,
  /\bpin(?![\s-]*code)(?![a-z])/i,
  /ओ\.?\s?टी\.?\s?पी|पासवर्ड|पास वर्ड|पिन(?![\s-]*कोड)|सीवीवी|गुप्त कोड/,
  /ఓ\.?\s?టీ\.?\s?పీ|ఓటిపి|పాస్‌?\s?వర్డ్|పిన్(?![\s-]*కోడ్)|సీవీవీ|రహస్య కోడ్/,
];
const PASSWORD_WORD = /\b(?:pass\s?word|pass\s?code|pwd)(?![a-z])|पासवर्ड|పాస్‌?\s?వర్డ్/gi;

const DIGIT_WORDS = [
  "zero", "oh", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "double", "triple",
  "shunya", "ek", "do", "teen", "char", "chaar", "paanch", "panch", "chhe", "che", "saat", "aath", "nau",
  "sunna", "okati", "rendu", "moodu", "mudu", "nalugu", "naalugu", "aidu", "ayidu", "aaru", "edu", "enimidi", "tommidi",
  "ज़ीरो", "जीरो", "शून्य", "एक", "दो", "तीन", "चार", "पांच", "पाँच", "छह", "छः", "छे", "सात", "आठ", "नौ", "डबल",
  "वन", "टू", "थ्री", "फोर", "फ़ोर", "फाइव", "सिक्स", "सेवन", "एट", "नाइन",
  "సున్నా", "జీరో", "ఒకటి", "రెండు", "మూడు", "నాలుగు", "ఐదు", "అయిదు", "ఆరు", "ఏడు", "ఎనిమిది", "తొమ్మిది", "డబుల్",
  "వన్", "టూ", "త్రీ", "ఫోర్", "ఫైవ్", "సిక్స్", "సెవెన్", "ఎయిట్", "నైన్",
];
const WORD = `(?:${DIGIT_WORDS.join("|")}|\\d+)`;
/** Three or more number words in a row, e.g. "four five six" or "एक दो तीन". */
const SPOKEN = new RegExp(`(?<![\\p{L}\\p{M}\\d])${WORD}(?:[\\s,.\\-]+${WORD}){2,}(?![\\p{L}\\p{M}\\d])`, "giu");
/** A run of digits that may be broken up by spaces, hyphens, commas or dots. */
const DIGITS = /\d(?:[\s,.\-]{0,2}\d)*/g;

/** Words that may follow "password" in an ordinary sentence. */
const ORDINARY = new Set(["reset", "change", "changed", "forgot", "forgotten", "wrong", "incorrect", "expired", "blocked", "locked", "working", "not", "problem", "issue", "and", "or", "to", "for", "with", "please", "new", "old", "my", "the", "a", "an", "update", "help"]);

/** Devanagari and Telugu digits become ASCII, one character for one, so positions still line up. */
const asciiDigits = (s: string) => s.replace(/[०-९౦-౯]/g, (d) => String(d.charCodeAt(0) - (d >= "౦" ? 0x0c66 : 0x0966)));

export interface Redaction { text: string; redacted: boolean }

/** @param expectingId the visitor was asked for a Branch ID, so a number without a secret word is expected. */
export function redact(input: string, { expectingId = false } = {}): Redaction {
  const plain = asciiDigits(input);
  const secret = KEYWORDS.some((k) => k.test(plain));
  const ranges: [number, number][] = [];
  const add = (start: number, length: number) => ranges.push([start, start + length]);
  const bare = /^[\s\d,.\-]+$/.test(plain);

  for (const m of plain.matchAll(DIGITS)) {
    const n = m[0].replace(/\D/g, "").length;
    // Account, card, Aadhaar and phone numbers; anything numeric beside a secret word; a code sent on its own.
    if ((secret && n >= 3) || (!expectingId && (n >= 9 || (bare && n >= 4)))) add(m.index, m[0].length);
  }
  if (secret) {
    for (const m of plain.matchAll(SPOKEN)) add(m.index, m[0].length);
    for (const key of plain.matchAll(PASSWORD_WORD)) {
      const from = key.index + key[0].length;
      const tail = plain.slice(from);
      const joined = /^\s*(?:is|was|:|=|-|hai|है)\s*:?\s*(\S+)/i.exec(tail);
      const next = /^\s*(\S+)/.exec(tail);
      const value = joined && !ORDINARY.has(joined[1].toLowerCase()) ? joined
        // Without "is": only something that looks like a password (digits or symbols).
        : next && /[\d@#$%^&*!_+=]/.test(next[1]) ? next : null;
      if (value) add(from + value[0].length - value[1].length, value[1].length);
    }
  }
  if (!ranges.length) return { text: input, redacted: false };

  ranges.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const [start, end] of ranges) {
    const last = merged[merged.length - 1];
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }
  let out = "";
  let at = 0;
  for (const [start, end] of merged) {
    out += input.slice(at, start) + REDACTED;
    at = end;
  }
  return { text: out + input.slice(at), redacted: true };
}

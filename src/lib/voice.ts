/**
 * Choosing a system voice and preparing text so that it sounds like a person talking.
 * Pure functions only: the browser calls live in hooks/useSpeech.ts.
 */
import { speechLang, type Lang } from "./types";

export interface VoiceLike { name: string; lang: string; voiceURI?: string; localService?: boolean; default?: boolean }

/** A calm, unhurried pace. "slow" is used when the visitor asks for a simpler explanation. */
export const RATE = { normal: 0.92, slow: 0.78 };

const tag = (lang: string) => lang.replace(/_/g, "-").toLowerCase();

/** Joke and effect voices that ship with some systems. */
const NOVELTY = /\b(albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|ralph|grandma|grandpa|rocko|shelley|sandy|flo|eddy|reed)\b/i;
/** Indian voices shipped by common systems. A small preference between otherwise equal voices. */
const INDIAN = /\b(neerja|prabhat|swara|madhur|shruti|mohan|heera|kalpana|hemant|veena|rishi|lekha|geeta|aditi|isha|sangeeta)/i;

/** Higher is better; null means the voice cannot speak this language. */
export function voiceScore(v: VoiceLike, lang: string): number | null {
  const want = tag(lang);
  const have = tag(v.lang);
  if (have.split("-")[0] !== want.split("-")[0]) return null;
  let score = 0;
  if (have === want) score += 30;
  else if (have === "en-gb") score += 8;
  else if (have === "en-us") score += 6;
  // Names are the only quality signal browsers give.
  if (/natural|neural/i.test(v.name)) score += 60;
  else if (/premium|enhanced|siri/i.test(v.name)) score += 50;
  else if (/^google/i.test(v.name)) score += 35;
  if (INDIAN.test(v.name)) score += 8;
  if (/espeak|compact|festival|pico/i.test(`${v.name} ${v.voiceURI ?? ""}`)) score -= 40;
  if (NOVELTY.test(v.name)) score -= 100;
  return score;
}

/** Every voice that can speak the language, best first. */
export function rankVoices<V extends VoiceLike>(voices: V[], lang: string): V[] {
  return voices
    .map((v, i) => ({ v, i, score: voiceScore(v, lang) }))
    .filter((x): x is { v: V; i: number; score: number } => x.score !== null)
    .sort((a, b) => b.score - a.score || Number(!!b.v.default) - Number(!!a.v.default) || a.i - b.i)
    .map((x) => x.v);
}

const ENDING: Record<Lang, (digits: string) => string> = {
  en: (d) => `a number ending in ${d}`,
  te: (d) => `${d} తో ముగిసే నంబర్`,
  hi: (d) => `${d} पर खत्म होने वाला नंबर`,
};

/** Rewrites marks that voices read badly. The words on screen are not changed. */
export function speechText(text: string, lang: string): string {
  const l = (tag(lang).split("-")[0] as Lang) in ENDING ? (tag(lang).split("-")[0] as Lang) : "en";
  return text
    .replace(/(?:X{3,}[\s-]*)+(\d+)/g, (_m, d: string) => ENDING[l](d))
    .replace(/\s+[—–]\s+/g, ", ")
    .replace(/;/g, ".")
    .replace(/(\p{L})\/(?=\p{L})/gu, "$1 ")
    .replace(/[“”"]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export interface SpeechPart { text: string; pause: number }

/** Chrome silently stops utterances of about 15 seconds, so long sentences are divided. */
const MAX = 180;

function shorten(sentence: string): string[] {
  if (sentence.length <= MAX) return [sentence];
  const out: string[] = [];
  let current = "";
  // Prefer to break after a comma; fall back to a space.
  for (const clause of sentence.split(/(?<=[,:])\s+/)) {
    for (const piece of clause.length > MAX ? clause.split(/\s+/) : [clause]) {
      if (current && current.length + piece.length + 1 > MAX) { out.push(current); current = piece; }
      else current = current ? `${current} ${piece}` : piece;
    }
  }
  if (current) out.push(current);
  return out;
}

/**
 * The language whose voice should read a sentence. Telugu or Hindi script needs that language's voice.
 * Sentences in Latin letters stay with the reply's own voice when it is Telugu or Hindi: Indian voices
 * read English words well, and a different voice for "Sure." or "Thank you." sounds like a second
 * person cutting in. (U+0964 and U+0965 are shared punctuation.)
 */
export function sentenceLang(sentence: string, primary: Lang): Lang {
  if (/[\u0c00-\u0c7f]/.test(sentence)) return "te";
  if (/[\u0900-\u0963\u0966-\u097f]/.test(sentence)) return "hi";
  if (primary !== "en") return primary;
  return /[a-z]/i.test(sentence) ? "en" : primary;
}

/**
 * Sentences with the voice language for each. A whole reply is read by one voice; the voice changes
 * only for a sentence written in another script, as in the three-language greeting.
 */
export function planSpeech(text: string, primary: Lang): (SpeechPart & { lang: string })[] {
  return splitForSpeech(speechText(text, primary)).map((p) => ({ ...p, lang: speechLang(sentenceLang(p.text, primary)) }));
}

/** Openers that make a reply sound scripted. Only whole leading phrases are removed. */
const FILLER = [
  /^(certainly|absolutely|of course|sure thing|great question|good question|no worries)\s*[!.,]\s*/i,
  /^(i(?:'d| would) be (?:happy|glad|delighted) to (?:help|assist)(?: you)?(?: with that)?)\s*[!.]\s*/i,
  /^(i(?:'m| am) (?:happy|glad|here) to (?:help|assist)(?: you)?(?: with that)?)\s*[!.]\s*/i,
  /^(thank you for (?:your question|asking|reaching out))\s*[!.]\s*/i,
];

/**
 * A reply as a patient person at the counter would say it: no stacked "Certainly! I'd be happy to
 * assist you!" openers and no exclamation marks, which voices read as forced cheerfulness.
 */
export function plainReply(text: string): string {
  let t = text.trim();
  for (let changed = true; changed;) {
    changed = false;
    for (const re of FILLER) {
      const next = t.replace(re, "");
      if (next !== t && next.trim()) { t = next; changed = true; }
    }
  }
  t = t.replace(/!+/g, ".").replace(/\.{2,}/g, ".").replace(/\s+/g, " ").trim();
  return t.charAt(0).toLocaleUpperCase() + t.slice(1);
}

/** One utterance per sentence, with a short breath after each and a longer one after a question. */
export function splitForSpeech(text: string): SpeechPart[] {
  const sentences: string[] = [];
  for (const s of text.split(/(?<=[.!?।])\s+/).map((x) => x.trim()).filter(Boolean)) {
    const prev = sentences[sentences.length - 1];
    // "R. Kumar" and a lone "1." are not the ends of sentences.
    if (prev && (/(^|\s)[A-Z]\.$/.test(prev) || /^\d{1,2}\.$/.test(prev) || /\b(e\.g|i\.e|Mr|Mrs|Dr)\.$/.test(prev))) sentences[sentences.length - 1] = `${prev} ${s}`;
    else sentences.push(s);
  }
  return sentences.flatMap((s) => {
    const parts = shorten(s);
    // Browsers add about 250 ms between utterances, so these give a natural 0.5 s breath after a
    // sentence and a longer one after a question, when the listener is expected to answer.
    return parts.map((p, i) => ({ text: p, pause: i < parts.length - 1 ? 60 : /\?$/.test(p) ? 450 : 280 }));
  });
}

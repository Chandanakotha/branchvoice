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

/** The language whose voice should read a sentence, judged by its script. (U+0964 and U+0965 are shared punctuation.) */
export function sentenceLang(sentence: string, primary: Lang): Lang {
  if (/[\u0c00-\u0c7f]/.test(sentence)) return "te";
  if (/[\u0900-\u0963\u0966-\u097f]/.test(sentence)) return "hi";
  return /[a-z]/i.test(sentence) ? "en" : primary;
}

/**
 * Sentences with the voice language for each. A mixed Telugu-English sentence is read whole by the
 * Telugu voice (changing voice mid-sentence sounds broken); a wholly English one gets an English voice.
 */
export function planSpeech(text: string, primary: Lang): (SpeechPart & { lang: string })[] {
  return splitForSpeech(speechText(text, primary)).map((p) => ({ ...p, lang: speechLang(sentenceLang(p.text, primary)) }));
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
    return parts.map((p, i) => ({ text: p, pause: i < parts.length - 1 ? 60 : /\?$/.test(p) ? 380 : 240 }));
  });
}

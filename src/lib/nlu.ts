import { tc } from "./content-i18n";
import type { BranchLocation, Lang, Service, ServiceKey, Snapshot } from "./types";

/**
 * Lightweight, rule-based understanding for English, Telugu and Hindi —
 * including romanised and mixed speech ("account kholna hai", "KYC update cheyali").
 * Deliberately conservative: when unsure we ask again rather than guess.
 */

export function normalize(text: string): string {
  return ` ${text
    .toLowerCase()
    .normalize("NFC")
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966)) // Devanagari digits
    .replace(/[౦-౯]/g, (d) => String(d.charCodeAt(0) - 0x0C66)) // Telugu digits
    .replace(/[.,!?;:"'’()\[\]|।॥\-–—_/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()} `;
}

/** ASCII words match on word boundaries; Indic words match as substrings (they inflect). */
export function has(text: string, words: string[]): boolean {
  const t = normalize(text);
  return words.some((w) => (/^[\x00-\x7f]+$/.test(w) ? t.includes(` ${w} `) : t.includes(w)));
}

const tokens = (t: string) => normalize(t).trim().split(" ").filter(Boolean);
export const wordCount = (t: string) => tokens(t).length;

const L = {
  yes: ["yes", "yeah", "yep", "yup", "ya", "correct", "right", "ok", "okay", "sure", "confirm", "confirmed", "yes please",
    "ha", "haan", "han", "haa", "ji", "ji haan", "sahi", "sahi hai", "theek", "thik", "avunu", "avnu", "aunu", "sare", "sari", "correct ga",
    "हाँ", "हां", " हा ", " जी ", "सही", "ठीक", "यस", "ओके", "बिल्कुल", "అవును", "సరే", "సరి", "ఔను", "యెస్", " ఎస్ ", "ఓకే", "కరెక్ట్", "సరైనది"],
  no: ["no", "nope", "not", "nahi", "nahin", "nai", "galat", "wrong", "incorrect", "kaadu", "kadu", "ledu", "vaddu", "thappu",
    "नहीं", "नही", " ना ", "गलत", "ग़लत", " नो ", "కాదు", "లేదు", "వద్దు", "తప్పు", " నో "],
  next: ["next", "continue", "go on", "proceed", "ready", "done", "move on", "go ahead", "next step", "carry on", "finished", "filled",
    "aage", "agla", "agle", "chalo", "ho gaya", "ho gya", "hogaya", "mundu", "tarvata", "taruvata", "ayipoyindi", "aipoyindi", "kanasaginchu",
    "नेक्स्ट", "आगे", "अगला", "अगले", "चलो", "चलिए", "हो गया", "तैयार", "जारी",
    "నెక్స్ట్", "తర్వాత", "తరువాత", "ముందుకు", "అయిపోయింది", "అయింది", "సిద్ధం", "కొనసాగించు", "కొనసాగిద్దాం", "కంటిన్యూ"],
  back: ["back", "go back", "previous", "last step", "peeche", "piche", "pichla", "pichhe", "venakki", "venukaku",
    "पीछे", "पिछला", "पिछले", "वापस", "बैक", "వెనక్కి", "వెనుకకు", "బ్యాక్"],
  repeat: ["repeat", "say again", "say that again", "once more", "again", "didn t hear", "did not hear", "pardon",
    "phir se", "fir se", "firse", "dobara", "dubara", "malli", "marokasari", "malli cheppu",
    "दोबारा", "दुबारा", "फिर से", "फिरसे", "रिपीट", "మళ్ళీ", "మళ్లీ", "మరోసారి", "రిపీట్"],
  simple: ["simple", "simpler", "simplify", "easy", "easier", "don t understand", "didn t understand", "do not understand", "not understand",
    "confused", "slowly", "slow down", "aasan", "asaan", "saral", "samajh nahi", "samjha nahi", "samjhi nahi", "dheere",
    "ardham kaledu", "artham kaledu", "nemmadi", "sulabham",
    "आसान", "सरल", "समझ नहीं", "समझा नहीं", "समझी नहीं", "धीरे", "అర్థం కాలేదు", "అర్ధం కాలేదు", "సులభంగా", "నెమ్మదిగా", "సింపుల్"],
  restart: ["restart", "start over", "start again", "new session", "from the beginning", "from beginning",
    "shuru se", "naye sire", "modati nunchi", "malli modalu",
    "शुरू से", "फिर से शुरू", "रीस्टार्ट", "మొదటి నుండి", "మళ్ళీ మొదలు", "రీస్టార్ట్"],
  human: ["staff", "human", "real person", "officer", "employee", "talk to staff", "talk to someone", "talk to manager", "need help from someone",
    "insaan", "karmachari", "bank wale", "sibbandi", "adhikari", "udyogi",
    "स्टाफ", "स्टाफ़", "कर्मचारी", "अधिकारी", "इंसान", "किसी से बात",
    "సిబ్బంది", "స్టాఫ్", "అధికారి", "ఉద్యోగి", "మనిషి"],
  stop: ["stop", "quiet", "be quiet", "stop talking", "shut up", "ruko", "bas", "chup", "aagu", "aapu", "aapandi",
    "रुको", "रुकिए", " बस ", "चुप", "ఆగు", "ఆపు", "ఆపండి", "ఆగండి"],
  langWord: ["language", "bhasha", "bhasa", "basha", "भाषा", "భాష"],
  langMod: ["in", "mein", "me", "lo", "speak", "talk", "switch", "change", "use", "please", "में", "बोलो", "बोलिए", "లో", "మాట్లాడు", "మాట్లాడండి"],
  capabilities: ["what can you do", "how does this work", "how to use", "kya kar sakte", "emi cheyagalavu", "ఏం చేయగలవు", "क्या कर सकते"],
};

export const isYes = (t: string) => has(t, L.yes);
export const isNo = (t: string) => has(t, L.no);
export const isNext = (t: string) => has(t, L.next);

const LANG_WORDS: Record<Lang, string[]> = {
  en: ["english", "inglish", "angrezi", "angreji", "अंग्रेज़ी", "अंग्रेजी", "इंग्लिश", "ఇంగ్లీష్", "ఇంగ్లిష్", "ఆంగ్లం"],
  te: ["telugu", "telegu", "telgu", "తెలుగు", "तेलुगु", "तेलगू", "तेलुगू"],
  hi: ["hindi", "hindee", "हिंदी", "हिन्दी", "హిందీ"],
};

export function detectLanguage(t: string): Lang | null {
  const hits = (Object.keys(LANG_WORDS) as Lang[]).filter((l) => has(t, LANG_WORDS[l]));
  return hits.length === 1 ? hits[0] : null;
}

export type GlobalAction = "stop" | "repeat" | "simplify" | "restart" | "human" | "back" | "langPicker" | "capabilities" | `lang:${Lang | "auto"}`;

/** Commands that work at every step. Returns null when the text is not a global command. */
export function globalCommand(t: string): GlobalAction | null {
  const words = wordCount(t);
  // Language switch: "in Hindi", "Telugu lo", "change language to English" — or just the language name.
  const lang = detectLanguage(t);
  if (lang && (words <= 2 || has(t, L.langMod) || has(t, L.langWord))) return `lang:${lang}`;
  if (has(t, L.langWord)) return "langPicker";
  if (has(t, L.restart)) return "restart";
  if (words <= 4 && has(t, L.stop)) return "stop";
  if (has(t, L.simple)) return "simplify";
  if (words <= 5 && has(t, L.repeat)) return "repeat";
  if (has(t, L.human)) return "human";
  if (has(t, L.capabilities)) return "capabilities";
  if (words <= 4 && has(t, L.back)) return "back";
  return null;
}

/** "Detect my language automatically again." */
export const asksAutomatic = (t: string) => wordCount(t) <= 4 && has(t, ["automatic", "auto", "automatically", "ऑटो", "ऑटोमैटिक", "ఆటో", "ఆటోమేటిక్"]);

/* ---------------- what is the visitor asking about? ---------------- */

export type Topic = "documents" | "form" | "fields" | "location" | "overview";

const WHERE = ["where", "which counter", "which desk", "what counter", "go to", "how to reach", "location", "kahan", "kaha", "kidhar", "kis counter", "ekkada", "ekkadiki", "yekkada",
  "कहाँ", "कहां", "किधर", "किस काउंटर", "ఎక్కడ", "ఏ కౌంటర్", "इक्कड़ा", "एक्कड़", "येक्कड़ा", "वेयर", "व्हेयर", "కహా", "వేర్"];
const DOCS = ["document", "documents", "papers", "proof", "proofs", "what to bring", "what should i bring", "what do i bring", "what do i need", "what to carry", "what should i carry", "kya lana", "kagaz", "kagaj", "dastavez", "patralu",
  "दस्तावेज़", "दस्तावेज", "कागज़", "कागज", "పత్రాలు", "పత్రం", "డాక్యుమెంట్"];
const FORM = ["form", "forms", "sample", "example form", "फॉर्म", "फ़ॉर्म", "ఫారం", "ఫామ్", "ఫారమ్"];
const FILL = ["fill", "filling", "fill up", "fill out", "bharna", "bhare", "nimpali", "भरना", "भरें", "भरूँ", "నింపాలి", "నింపడం"];
const SUBMIT = ["submit", "give the form", "hand over", "jama", "ivvali", "सबमिट", "जमा", "ఇవ్వాలి"];
const HOW = ["how do i", "how to", "how can i", "procedure", "process", "steps", "kaise", "ela", "कैसे", "तरीका", "ఎలా"];

export function detectTopic(t: string): Topic | null {
  const where = has(t, WHERE);
  if (where && has(t, SUBMIT)) return "location";
  if (has(t, FILL)) return "fields";
  if (has(t, FORM)) return "form";
  if (has(t, DOCS)) return "documents";
  if (where) return "location";
  if (has(t, HOW)) return "overview";
  return null;
}

export const asksWhere = (t: string) => has(t, WHERE);

const UPDATE = ["update", "change", "correct", "correction", "modify", "new", "register", "link", "add", "shifted", "moved", "badalna", "badal", "badle", "sudhar", "marchali", "marchu", "marchandi",
  "अपडेट", "बदल", "सुधार", "नया", "जोड़", "మార్చ", "అప్‌డేట్", "అప్డేట్", "కొత్త", "సరిచేయ"];

/** "I don't have…", "without…" */
export const isMissing = (t: string) => isNo(t) || has(t, ["don t", "dont", "do not", "without", "lost", "बिना", "లేకుండా"]);

export const isThanks = (t: string) => wordCount(t) <= 5 && has(t, ["thank you", "thanks", "dhanyavad", "shukriya", "धन्यवाद", "शुक्रिया", "ధన్యవాదాలు", "థాంక్స్"]);
export const isGreeting = (t: string) => wordCount(t) <= 2 && has(t, ["hello", "hi", "hey", "help", "namaste", "namaskaram", "madad", "sahayam", "नमस्ते", "मदद", "నమస్కారం", "సహాయం"]);

/* Words that carry no subject in "where do I go?" */
const WHERE_FILLER = new Set(["where", "which", "what", "counter", "desk", "section", "do", "does", "i", "go", "to", "should", "must", "need", "is", "are", "the", "my", "me", "now", "next", "then", "submit", "give", "hand", "over", "in", "on", "at", "form", "it", "this", "that", "these", "for", "please", "can", "we", "have", "has", "after", "am", "a", "an", "of", "work", "done", "location", "how", "reach", "will", "ok", "okay", "so", "and", "get", "done",
  "kahan", "kaha", "kidhar", "kis", "jana", "jaana", "jaun", "hai", "mujhe", "par", "jama", "karna", "karu", "ekkada", "ekkadiki", "yekkada", "vellali", "nenu", "ivvali", "undi", "undhi"]);
const WHERE_FILLER_INDIC = ["कहाँ", "कहां", "किधर", "किस", "काउंटर", "जाना", "जाऊ", "जाए", "है", "मुझे", "जमा", "कर", "फॉर्म", "फ़ॉर्म", "यह", "इस", "ఎక్కడ", "ఏ", "కౌంటర్", "ఉంది", "ఉంద", "इक्कड़", "येक्कड़", "उंडी", "వెళ్ళ", "వెళ్ల", "నేను", "ఇవ్వ", "ఫారం", "ఫామ్", "ఇది", "దీన్ని", "చేయాలి"];
const WHERE_FILLER_SHORT = new Set(["पर", "में", "को", "का", "की", "के", "मैं", "कि", "కి", "కు", "లో", "నా"]);

/** True when a "where" question names no particular thing, so it must mean the current task. */
export function isGenericWhere(t: string): boolean {
  return tokens(t).every((w) => WHERE_FILLER.has(w) || WHERE_FILLER_SHORT.has(w) || WHERE_FILLER_INDIC.some((f) => w.startsWith(f)));
}

const VAGUE = new Set(["assistance", "services", "service", "updates", "general", "customer", "guidance", "enquiries", "help", "supply", "other", "account", "opening", "card", "cash"]);
const singular = (w: string) => (/^[a-z]{4,}s$/.test(w) ? w.slice(0, -1) : w);

/** "Where do I get a token?" — find the section whose configured tasks mention it. */
export function matchFunction(config: Snapshot, t: string): BranchLocation | null {
  if (has(t, SUBMIT)) return null;
  const said = new Set(tokens(t).map(singular));
  return config.locations.find((l) => l.functions.some((f) =>
    [f, tc(f, "te"), tc(f, "hi")].some((name) => tokens(name).map(singular).some((w) => w.length >= 4 && !VAGUE.has(w) && said.has(w))))) ?? null;
}

export type InfoQuestion = "hours" | "branchAddress" | "contact" | "safety";

export function detectInfo(t: string): InfoQuestion | null {
  if (has(t, ["otp", "password", "cvv", "ओटीपी", "पासवर्ड", "ఓటీపీ", "పాస్‌వర్డ్"]) || (has(t, ["pin", "पिन", "పిన్"]) && !has(t, ["pin code", "pincode", "पिन कोड", "పిన్ కోడ్"]))) return "safety";
  if (has(t, ["hours", "timing", "timings", "open till", "closing time", "opening time", "what time", "kab band", "working hours", "when do you close", "when do you open",
    "बंद कब", "टाइमिंग", "कब खुलता", "పని వేళలు", "టైమింగ్", "ఎప్పుడు మూస"])) return "hours";
  if (has(t, UPDATE)) return null;
  if (has(t, ["address", "pin code", "pincode", "पता", "చిరునామా"]) &&has(t, ["branch", "bank", "शाखा", "ब्रांच", "శాఖ", "బ్రాంచ్"])) return "branchAddress";
  if (has(t, ["contact", "phone number", "telephone", "call the branch", "branch number", "संपर्क", "సంప్రదింపు"]) && has(t, ["branch", "bank", "contact", "शाखा", "ब्रांच", "శాఖ", "బ్రాంచ్", "संपर्क", "సంప్రదింపు"])) return "contact";
  return null;
}

/* ---------------- matching a request to a configured service ---------------- */

function builtinKeys(t: string): ServiceKey[] {
  const out: ServiceKey[] = [];
  const cheque = has(t, ["cheque", "chequebook", "cheque book", "check book", "checkbook", "चेक", "చెక్"]);
  if (cheque) out.push("chequebook");

  if (has(t, ["passbook", "pass book", "पासबुक", "पास बुक", "పాస్‌బుక్", "పాస్ బుక్", "పాస్బుక్"])) {
    const fresh = has(t, ["new", "another", "lost", "missing", "damaged", "full", "naya", "nayi", "kho", "kotha", "poyindi", "नई", "नया", "खो", "గుమ్", "కొత్త", "పోయింది"]);
    const update = has(t, ["update", "print", "printing", "entry", "entries", "अपडेट", "प्रिंट", "एंट्री", "ప్రింట్", "ఎంట్రీ", "అప్‌డేట్", "అప్డేట్"]);
    if (fresh && !update) out.push("passbook_new");
    else if (update && !fresh) out.push("passbook_update");
    else out.push("passbook_update", "passbook_new");
  }

  const mobileBanking = has(t, ["mobile banking", "net banking", "netbanking", "internet banking", "banking app", "bank app", "the app", "my app", "app", "upi", "login", "log in",
    "मोबाइल बैंकिंग", "नेट बैंकिंग", "ऐप", "एप", "మొబైల్ బ్యాంకింగ్", "నెట్ బ్యాంకింగ్", "యాప్"]);
  if (mobileBanking) out.push("mobile_banking");

  const otherId = has(t, ["pan card", "aadhaar card", "aadhar card", "voter", "id card", "ration card"]);
  if (has(t, ["debit card", "debitcard", "atm card", "डेबिट", "एटीएम कार्ड", "డెబిట్", "ఏటీఎం కార్డ్", "ఏటీఎం కార్డు"]) ||
    (!otherId && has(t, ["card", "कार्ड", "కార్డు", "కార్డ్"]) && has(t, ["new", "apply", "block", "blocked", "lost", "naya", "kotha", "atm", "नया", "కొత్త"])) ||
    (has(t, ["atm", "एटीएम", "ఏటీఎం"]) && has(t, ["new", "apply", "naya", "kotha", "नया", "కొత్త"]))) out.push("atm_card");

  if (!mobileBanking && has(t, ["mobile", "phone", "मोबाइल", "फोन", "फ़ोन", "మొబైల్", "ఫోన్"]) && (has(t, UPDATE) || has(t, ["number", "नंबर", "నంబర్"]))) out.push("mobile_update");
  if (has(t, ["address", "पता", "पते", "చిరునామా", "అడ్రస్"]) && (has(t, UPDATE) || wordCount(t) <= 2)) out.push("address_update");
  if (has(t, ["kyc", "k y c", "know your customer", "केवाईसी", "के वाई सी", "కేవైసీ"])) out.push("kyc");

  const savings = has(t, ["savings", "saving", "bachat", "podupu", "సేవింగ్", "పొదుపు", "सेविंग", "बचत"]);
  const account = has(t, ["account", "khata", "khaata", "khatha", "acount", "अकाउंट", "खाता", "అకౌంట్", "ఖాతా"]);
  const opening = has(t, ["open", "opening", "new", "start", "create", "kholna", "kholni", "kholo", "khol", "naya", "teravali", "tericha", "kotha",
    "thiruvali", "theravali",
    "ओपन", "खोल", "नया", "तेरवाली", "तेरावली", "थेरावली", "ఓపెన్", "తెరవ", "తెరుచు", "కొత్త", "ఖోల్", "కోల్నా"]);
  if (!out.length && (savings || (account && opening))) out.push("account_open");

  if (!out.length && has(t, ["something else", "other enquiry", "other work", "kuch aur", "कुछ और", "ఇంకేదైనా", "ఇతర"])) out.push("other");
  return out;
}

const GENERIC = new Set(["new", "update", "change", "request", "banking", "bank", "service", "services", "the", "and", "for", "of", "or", "to", "my", "card", "account", "other", "enquiry", "issues", "issue", "open", "opening", "number", "form", "details"]);

/** Phrases a visitor might use that name this service directly. */
const phrases = (name: string, aliases: string) =>
  [name, tc(name, "te"), tc(name, "hi"), ...aliases.split(",")].map((p) => normalize(p).trim()).filter((p) => p.length >= 2);

export interface ServiceMatch { ids: string[]; unavailable?: string }

export function matchServices(config: Snapshot, t: string): ServiceMatch {
  // 1. The visitor used the configured name or one of its extra words.
  let best = 0;
  let exact: string[] = [];
  for (const s of config.services) {
    const score = Math.max(0, ...phrases(s.name, s.aliases).filter((p) => has(t, [p])).map((p) => p.length));
    if (score > best) { best = score; exact = [s.id]; }
    else if (score && score === best) exact.push(s.id);
  }
  const keys = builtinKeys(t);
  const byKey = keys.flatMap((k) => config.services.filter((s) => s.key === k).map((s) => s.id));
  // A longer direct phrase is more specific than a keyword rule; short single words are not.
  if (exact.length && (best >= 8 || !byKey.length)) return { ids: exact };
  if (byKey.length) return { ids: [...new Set(byKey)] };

  // 2. A configured name's distinctive words all appear (custom and renamed services).
  const said = new Set(tokens(t));
  const loose = config.services.filter((s) => {
    const sig = tokens(s.name).filter((w) => w.length >= 3 && !GENERIC.has(w));
    return sig.length > 0 && sig.every((w) => said.has(w));
  });
  if (loose.length) return { ids: loose.map((s) => s.id) };

  // 3. Recognised, but switched off at this branch.
  const off = config.disabledServices.find((d) => keys.includes(d.key) || phrases(d.name, d.aliases).some((p) => has(t, [p])));
  return off ? { ids: [], unavailable: off.name } : { ids: [] };
}

/* ---------------- sections and counters ---------------- */

const SAFE_NUM: Record<string, string> = {
  one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10",
  ek: "1", teen: "3", char: "4", chaar: "4", paanch: "5", okati: "1", rendu: "2", moodu: "3", nalugu: "4", aidu: "5",
  "एक": "1", "दो": "2", "तीन": "3", "चार": "4", "पांच": "5", "पाँच": "5", "वन": "1", "टू": "2", "थ्री": "3", "फोर": "4",
  "ఒకటి": "1", "ఒకటో": "1", "రెండు": "2", "రెండో": "2", "మూడు": "3", "మూడో": "3", "నాలుగు": "4", "నాలుగో": "4", "వన్": "1", "టూ": "2", "త్రీ": "3", "ఫోర్": "4",
};
const COUNTER_WORDS = new Set(["counter", "काउंटर", "కౌంటర్"]);
const SKIP = new Set(["number", "no", "num", "नंबर", "నంబర్"]);

function counterNumber(t: string): string | null {
  const w = tokens(t);
  for (let i = 0; i < w.length; i++) {
    if (!COUNTER_WORDS.has(w[i])) continue;
    let j = i + 1;
    while (j < w.length && SKIP.has(w[j])) j++;
    const n = w[j] && (/^\d{1,2}$/.test(w[j]) ? w[j] : SAFE_NUM[w[j]]);
    if (n) return n;
  }
  return null;
}

export type LocationMatch = { location: BranchLocation } | { missing: string } | null;

export function matchLocation(config: Snapshot, t: string): LocationMatch {
  const n = counterNumber(t);
  if (n) {
    const found = config.locations.find((l) => new RegExp(`(^|\\D)${n}(\\D|$)`).test(normalize(l.name)) && (l.type === "counter" || has(l.name, ["counter"])));
    return found ? { location: found } : { missing: `Counter ${n}` };
  }
  let best: BranchLocation | null = null;
  let len = 0;
  for (const l of config.locations) {
    for (const p of phrases(l.name, "")) if (p.length > len && has(t, [p])) { best = l; len = p.length; }
  }
  if (best) return { location: best };
  if (!asksWhere(t) && wordCount(t) > 4) return null;
  const byType = (words: string[], types: BranchLocation["type"][]) =>
    has(t, words) ? config.locations.find((l) => types.includes(l.type)) : undefined;
  const hit =
    byType(["enquiry desk", "enquiry counter", "enquiry section", "inquiry", "help desk", "helpdesk", "information desk", "reception", "पूछताछ", "విచారణ"], ["enquiry", "helpdesk"]) ??
    byType(["exit", "way out", "go out", "बाहर", "एग्ज़िट", "బయటికి", "ఎగ్జిట్"], ["exit"]) ??
    byType(["manager", "मैनेजर", "प्रबंधक", "మేనేజర్"], ["manager"]);
  return hit ? { location: hit } : null;
}

/* ---------------- configured questions and documents ---------------- */

const STOP = new Set(["i", "my", "me", "the", "a", "an", "is", "am", "are", "to", "do", "does", "how", "can", "what", "where", "of", "in", "on", "it", "and", "or", "for", "you", "your", "please", "have", "has"]);
const content = (t: string) => tokens(t).filter((w) => !STOP.has(w));

export function matchFaq(config: Snapshot, t: string, currentId: string | null): { serviceId: string; faqId: string } | null {
  const said = new Set(content(t));
  let best: { serviceId: string; faqId: string; score: number } | null = null;
  for (const s of config.services) {
    for (const f of s.faqs) {
      for (const q of [f.q, tc(f.q, "te"), tc(f.q, "hi")]) {
        const want = [...new Set(content(q))];
        if (!want.length) continue;
        const hit = want.filter((w) => said.has(w)).length;
        const ratio = hit / want.length;
        if (hit < Math.min(2, want.length) || ratio < 0.6) continue;
        const score = ratio + hit / 100 + (s.id === currentId ? 0.001 : 0);
        if (!best || score > best.score) best = { serviceId: s.id, faqId: f.id, score };
      }
    }
  }
  return best && { serviceId: best.serviceId, faqId: best.faqId };
}

const DOC_GENERIC = new Set(["बैंक", "बैंक को", "और", "दस्तावेज़", "బ్యాంక్", "బ్యాంకు", "పత్రాలు", "ఇతర", "proof", "card", "your", "the", "accepted", "bank", "document", "documents", "size", "other", "any", "number", "account", "identity", "address", "old", "new", "for", "example", "another", "asks", "have", "still", "you", "if", "or", "by"]);

export function matchDocument(service: Service, t: string): string | null {
  const said = ` ${tokens(t).join(" ")} `;
  for (const d of service.documents) {
    for (const name of [d.name, tc(d.name, "te"), tc(d.name, "hi")]) {
      const w = tokens(name);
      const single = w.some((x) => x.length >= 3 && !DOC_GENERIC.has(x) && said.includes(` ${x} `));
      const pair = w.some((x, i) => i > 0 && said.includes(` ${w[i - 1]} ${x} `) && !(STOP.has(x) || STOP.has(w[i - 1])));
      if (single || pair) return d.id;
    }
  }
  return null;
}

/* ---------------- branch ID ---------------- */

const NUM: Record<string, string> = {
  zero: "0", oh: "0", one: "1", won: "1", two: "2", to: "2", too: "2", three: "3", tree: "3", four: "4", for: "4", five: "5",
  six: "6", seven: "7", eight: "8", ate: "8", nine: "9",
  shunya: "0", sunna: "0", ek: "1", do: "2", teen: "3", char: "4", chaar: "4", paanch: "5", panch: "5", chhe: "6", che: "6",
  saat: "7", sat: "7", aath: "8", nau: "9", okati: "1", rendu: "2", moodu: "3", mudu: "3", naalugu: "4", nalugu: "4", aidu: "5",
  aaru: "6", edu: "7", enimidi: "8", tommidi: "9",
  "शून्य": "0", "ज़ीरो": "0", "जीरो": "0", "एक": "1", "दो": "2", "तीन": "3", "चार": "4", "पांच": "5", "पाँच": "5", "छह": "6", "छः": "6",
  "सात": "7", "आठ": "8", "नौ": "9", "वन": "1", "टू": "2", "थ्री": "3", "फोर": "4", "फ़ोर": "4", "फाइव": "5", "फ़ाइव": "5", "सिक्स": "6",
  "सेवन": "7", "एट": "8", "नाइन": "9",
  "సున్నా": "0", "జీరో": "0", "ఒకటి": "1", "ఒక": "1", "రెండు": "2", "మూడు": "3", "నాలుగు": "4", "ఐదు": "5", "ఆరు": "6", "ఏడు": "7",
  "ఎనిమిది": "8", "తొమ్మిది": "9", "వన్": "1", "టు": "2", "త్రీ": "3", "ఫోర్": "4", "ఫైవ్": "5", "సిక్స్": "6", "సెవెన్": "7",
  "ఎయిట్": "8", "నైన్": "9",
};

const LETTER: Record<string, string> = {
  ay: "A", bee: "B", be: "B", see: "C", sea: "C", cee: "C", dee: "D", de: "D", ee: "E", ef: "F", eff: "F", gee: "G", ji: "G",
  aitch: "H", aych: "H", haitch: "H", eych: "H", eye: "I", jay: "J", jey: "J", kay: "K", el: "L", ell: "L", em: "M", en: "N",
  pee: "P", queue: "Q", cue: "Q", ar: "R", are: "R", es: "S", ess: "S", tee: "T", you: "U", vee: "V", ve: "V", ex: "X", why: "Y",
  wai: "Y", zed: "Z", zee: "Z",
  "ए": "A", "बी": "B", "सी": "C", "डी": "D", "ई": "E", "एफ": "F", "एफ़": "F", "जी": "G", "एच": "H", "आई": "I", "जे": "J", "के": "K",
  "एल": "L", "एम": "M", "एन": "N", "ओ": "O", "पी": "P", "क्यू": "Q", "आर": "R", "एस": "S", "टी": "T", "यू": "U", "वी": "V",
  "डब्ल्यू": "W", "एक्स": "X", "वाई": "Y", "ज़ेड": "Z", "जेड": "Z",
  "ఏ": "A", "బీ": "B", "బి": "B", "సీ": "C", "సి": "C", "డీ": "D", "డి": "D", "ఈ": "E", "ఎఫ్": "F", "జీ": "G", "జి": "G",
  "హెచ్": "H", "ఐ": "I", "జే": "J", "కే": "K", "ఎల్": "L", "ఎం": "M", "ఎమ్": "M", "ఎన్": "N", "ఓ": "O", "పీ": "P", "పి": "P",
  "క్యూ": "Q", "ఆర్": "R", "ఎస్": "S", "టీ": "T", "టి": "T", "యూ": "U", "వీ": "V", "వి": "V", "డబ్ల్యూ": "W", "ఎక్స్": "X",
  "వై": "Y", "జెడ్": "Z",
};

const FILLER = new Set([
  "yes", "no", "yeah", "and", "hello", "hi", "haan", "han", "what", "how", "help", "my", "branch", "id", "is", "the", "number", "code", "it", "its", "think", "please", "ok", "okay", "this", "an", "of", "dash", "hyphen", "umm", "hmm", "uhh", "err", "ahh", "uh", "erm",
  "mera", "meri", "mere", "hai", "ka", "ki", "naa", "na", "nenu", "idhi", "idi", "andi", "sir", "madam", "ji", "um", "so",
  "ब्रांच", "आईडी", "है", "मेरी", "मेरा", "मेरे", "का", "की", "नंबर", "शाखा", "బ్రాంచ్", "ఐడీ", "ఐడి", "నా", "మా", "నంబర్", "శాఖ", "అండి",
]);

/** Turn spoken or typed text such as "S B I, L B N, double zero one" into "SBILBN001". */
export function spokenCode(text: string): string {
  let out = "";
  let repeat = 1;
  const words = tokens(text);
  for (const [i, tok] of words.entries()) {
    // "I think…" is filler, but a lone "I" inside an ID (S B I) is a letter.
    if (FILLER.has(tok) || (tok === "i" && ["think", "am", "have", "said", "mean"].includes(words[i + 1]))) continue;
    if (tok === "double" || tok === "डबल" || tok === "డబుల్") { repeat = 2; continue; }
    if (tok === "triple" || tok === "ट्रिपल" || tok === "ట్రిపుల్") { repeat = 3; continue; }
    let piece = "";
    if (NUM[tok]) piece = NUM[tok];
    else if (LETTER[tok]) piece = LETTER[tok];
    else if (/^[a-z0-9]+$/.test(tok) && (tok.length <= 4 || /\d/.test(tok))) piece = tok.toUpperCase();
    else continue; // ignore unrelated words
    out += piece.length === 1 ? piece.repeat(repeat) : piece;
    repeat = 1;
  }
  return out;
}

/** O and 0 sound identical when spoken, so they compare as equal. */
const loose = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/O/g, "0");

export function codeMatches(heard: string, actual: string): boolean {
  return !!loose(actual) && loose(heard) === loose(actual);
}

/** Read an ID out loud character by character: "D, E, M, O". */
export const spellId = (id: string) => id.replace(/[^A-Za-z0-9]/g, "").split("").join(", ");

/** "I don't know which service I need", "naaku teliyadu", "pata nahi". */
export const isUnsure = (t: string) => has(t, [
  "don't know", "dont know", "do not know", "not sure", "no idea", "which service", "what service", "confused", "help desk",
  "teliyadu", "teliyatledu", "telidu", "pata nahi", "pata nahin", "maloom nahi", "samajh nahi",
  "पता नहीं", "मालूम नहीं", "कौन सी सेवा", "తెలియదు", "తెలియట్లేదు", "ఏ సేవ",
]);

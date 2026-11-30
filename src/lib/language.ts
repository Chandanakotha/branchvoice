import { normalize } from "./nlu";
import type { Lang, SessionState } from "./types";

/**
 * Which language, and which mix, did the visitor just use? Worked out from the words of the transcript.
 *
 * The browser's speech recognition cannot tell us this: it must be told one language before the
 * visitor speaks, and it reports no detected language. It also writes other languages in its own
 * script (a Telugu recogniser writes English and Hindi in Telugu letters), so script alone proves
 * nothing. The word lists below therefore cover each language in the scripts it can arrive in.
 *
 * This is a small word-list method, not a language model. When it has too little to go on it says so,
 * and the conversation keeps its language or asks the visitor to repeat. The transcript is only read,
 * never rewritten.
 */

/** Spelling differences that do not matter here: joiners, the Devanagari dot below and chandrabindu. */
const fold = (w: string) => w.normalize("NFD").replace(/[‌‍़]/g, "").replace(/ँ/g, "ं").normalize("NFC");
const words = (list: string) => new Set(list.trim().split(/\s+/).map(fold));

/** Words people use in all three languages. They say nothing about which one is being spoken. */
const SHARED = words(`
  bank banking account accounts passbook pass book cheque check chequebook checkbook atm debit credit card kyc form forms counter token slip
  mobile phone number branch id otp pin password upi net app pan aadhaar aadhar savings saving current cash deposit withdrawal
  manager staff document documents photo photos address signature proof
  hi hello hey ok okay yes no sir madam ji english hindi telugu automatic auto
  बैंक बैंकिंग अकाउंट एकाउंट पासबुक पास बुक चेक चेकबुक एटीएम डेबिट कार्ड केवाईसी फॉर्म काउंटर टोकन मोबाइल फोन नंबर ब्रांच आईडी ओटीपी पिन पासवर्ड
  ऐप पैन आधार सेविंग्स कैश मैनेजर स्टाफ डॉक्यूमेंट डॉक्यूमेंट्स फोटो एड्रेस हेलो हैलो हाय हाई ही ओके यस नो सर मैडम जी इंग्लिश हिंदी तेलुगु
  బ్యాంక్ బ్యాంకు బ్యాంకింగ్ అకౌంట్ ఎకౌంట్ పాస్‌బుక్ పాస్ బుక్ పాసుబుక్ చెక్ ఏటీఎం డెబిట్ కార్డ్ కార్డు కేవైసీ కేవైసి ఫారం ఫామ్ ఫారమ్ కౌంటర్ టోకెన్ మొబైల్ ఫోన్ నంబర్
  బ్రాంచ్ ఐడీ ఐడి ఓటీపీ పిన్ పాస్‌వర్డ్ యాప్ పాన్ ఆధార్ సేవింగ్స్ క్యాష్ మేనేజర్ స్టాఫ్ డాక్యుమెంట్ డాక్యుమెంట్లు ఫోటో అడ్రస్ హలో హాయ్ ఓకే యెస్ నో సార్ మేడమ్ ఇంగ్లీష్ హిందీ తెలుగు
`);

/** English sentence words: the sign that someone is speaking English, in whichever script it was written. */
const ENGLISH_GRAMMAR = words(`
  i want wanna to a an the is am are my me where what how can could need you your of for which should do does did have has with this that it we
  will would and there get tell show from about don t not when why who
  आई वांट वॉन्ट टू टु द ए एन इज आर एम माय माई मी वेयर व्हेयर वेर व्हाट वॉट हाउ कैन कुड नीड यू योर ऑफ फॉर विच शुड डू डज हैव विथ दिस इट वी विल वुड एंड देयर गेट टेल शो फ्रॉम अबाउट व्हेन
  ఐ వాంట్ టు టూ ద ది ఎ యాన్ ఈజ్ ఇజ్ ఆర్ యామ్ మై వేర్ వాట్ హౌ కెన్ కుడ్ నీడ్ యు యూ యువర్ ఆఫ్ ఫర్ ఫార్ విచ్ షుడ్ డు డూ డజ్ హావ్ విత్ దిస్ ఇట్ విల్ వుడ్ అండ్ దేర్ గెట్ టెల్ షో ఫ్రమ్ అబౌట్ వెన్
`);

/** Other English words. Inside a Telugu or Hindi sentence they make it a mixed one. */
const ENGLISH_WORDS = words(`
  open opening close update change new old fill submit apply lost block blocked print help please like go back next repeat stop start again
  sample blank filled bring carry timing hours working problem issue request correct wrong login simple simpler slow slowly
  say speak talk see give take send link add done ready finished continue thank thanks much more once all any money here
  ओपन क्लोज अपडेट चेंज न्यू ओल्ड फिल सबमिट अप्लाई लॉस्ट ब्लॉक प्रिंट हेल्प प्लीज लाइक गो बैक नेक्स्ट रिपीट स्टॉप स्टार्ट प्रॉब्लम सिंपल थैंक्स थैंक
  ఓపెన్ క్లోజ్ అప్డేట్ అప్‌డేట్ చేంజ్ న్యూ ఓల్డ్ ఫిల్ సబ్మిట్ అప్లై లాస్ట్ బ్లాక్ ప్రింట్ హెల్ప్ ప్లీజ్ లైక్ గో బ్యాక్ నెక్స్ట్ రిపీట్ స్టాప్ స్టార్ట్ ప్రాబ్లమ్ సింపుల్ థాంక్స్ థాంక్యూ
`);

/** These are also ordinary Hindi or Telugu words in Latin letters, so they never make a sentence "mixed". */
const AMBIGUOUS = words("me to do is a the we so ఏ ఎ ए द");

/** Telugu: in Telugu script, in Latin letters (en-IN recogniser) and in Devanagari (hi-IN recogniser). */
const TELUGU = words(`
  నాకు నేను మాకు మీరు కావాలి కావాలా చేయాలి చెయ్యాలి చేయండి చెప్పండి ఎక్కడ ఎక్కడికి ఎలా ఏమి ఏం ఏమిటి ఎంత ఎప్పుడు ఉంది ఉందా ఉన్నాయి లేదు అవును కాదు వద్దు
  వెళ్ళాలి వెళ్లాలి ఇవ్వాలి తెరవాలి కొత్త తీసుకురావాలి కోసం గురించి సరే తర్వాత తరువాత వెనక్కి మళ్ళీ మళ్లీ ధన్యవాదాలు నమస్కారం ఖాతా మార్చాలి పోయింది నింపాలి
  naaku naku nako nenu maaku maku meeru miru kavali kaavali kaavaali kavaali kavala cheyali cheyyali cheyaali cheyyaali cheali cheyandi cheyyandi
  cheppandi cheppu chesukovali ekkada yekkada yakkada ekkadiki ela yela emi enti emiti enta eppudu undi undhi unda unnayi ledu avunu avnu aunu kaadu vaddu
  vellali ivvali teravali theravali thiruvali tericha kotha kottha teesukuravali thisukuravali kosam gurinchi sare tarvata taruvata venakki malli
  dhanyavadalu namaskaram marchali maarchali poyindi nimpali andi kooda kuda inka ippudu ardham artham kaledu nunchi daggara
  नाकु नक नेनु कावाली कवाली कव्वाली चेयली चेयाली चेय्याली इक्कड़ा एक्कड़ एक्कड़ा येक्कड़ा उंडी उन्दी लेदु अवुनु कादु एला तेरावली थेरावली तेरवाली
`);

/** Hindi: in Devanagari, in Latin letters (en-IN recogniser) and in Telugu script (te-IN recogniser). */
const HINDI = words(`
  मुझे मुझको मेरा मेरी मेरे हम आप है हैं हूं था थी चाहिए चाहता चाहती खोलना खोलनी करना करनी करें करूं कीजिए बताइए बताओ दीजिए कहां किधर कैसे क्या कब कितना कौन
  नहीं हां के लिए में और को का की पर से लाना भरना जाना जमा निकालना निकालने नया नई खाता फिर आगे पीछे धन्यवाद नमस्ते शुक्रिया बदलना बनवाना पैसे कुछ अभी ठीक अच्छा
  mujhe mujhko mera meri mere hum aap apna hai hain hoon tha chahiye chahie chaahiye chaiye kholna kholni kholo karna karni karne karu karun karein karen
  kijiye kijie bataiye batao bataye dijiye kahan kaha kidhar kaise kya kyun kab kitna kitne kaun kaunsa nahi nahin haan aur ke liye mein
  lana laana bharna jana jaana jama nikalna nikalne naya nayi khata phir fir dobara aage peeche piche namaste dhanyavad shukriya badalna banwana paisa paise
  kuch abhi theek thik accha achha sakta sakte sakti raha rahi hoga milega milegi lagega lagenge wala wali samajh gaya
  ముజే ముజీ ముఝే మేరా మేరీ చాహియే చాహియె హై ఖోల్నా కోల్నా కర్నా కర్నాహే కహా కహాన్ కహాఁ కైసే క్యా నహీ నహి కీజియే బతాయియే బతాయే
`);

export type Strength = "strong" | "weak" | "none";

export interface Detected {
  /** Null when the words do not point to a language. */
  lang: Lang | null;
  /** Telugu or Hindi with everyday English words in it (banking terms alone do not count). */
  mixed: boolean;
  strength: Strength;
  /** Telugu and Hindi evidence in equal measure: do not choose. */
  conflict: boolean;
  /** How many words supported the choice. */
  evidence: number;
  /** No listed word was found: the choice rests only on the script the words are written in. */
  byScript: boolean;
}

const TELUGU_SCRIPT = /[ఀ-౿]/;
const DEVANAGARI = /[ऀ-ॿ]/;

export function detectStyle(text: string): Detected {
  let te = 0, hi = 0, grammar = 0, english = 0, mixing = 0, scriptTe = 0, scriptHi = 0;
  for (const raw of normalize(text.replace(/\[REDACTED\]/g, " ")).trim().split(" ")) {
    const w = fold(raw);
    if (!w || SHARED.has(w) || /^\d+$/.test(w)) continue;
    if (TELUGU.has(w)) te++;
    else if (HINDI.has(w)) hi++;
    else if (ENGLISH_GRAMMAR.has(w) || ENGLISH_WORDS.has(w)) {
      if (ENGLISH_GRAMMAR.has(w)) grammar++; else english++;
      if (!AMBIGUOUS.has(w)) mixing++;
    } else if (TELUGU_SCRIPT.test(w)) scriptTe++;
    else if (DEVANAGARI.test(w)) scriptHi++;
  }
  const found = (lang: Lang | null, strength: Strength, evidence: number, mixed = false, conflict = false, byScript = false): Detected => ({ lang, mixed, strength, conflict, evidence, byScript });
  const englishCount = grammar + english;
  const englishSentence = grammar >= 2 || (grammar >= 1 && english >= 2) || english >= 3;

  if (te + hi > 0) {
    if (te && hi && Math.max(te, hi) < 2 * Math.min(te, hi)) return found(null, "none", 0, false, true);
    // One stray word in a long English sentence ("…, haan") does not change the language.
    if (te + hi === 1 && grammar >= 4) return found("en", "strong", grammar);
    return found(te > hi ? "te" : "hi", "strong", Math.max(te, hi), mixing > 0);
  }
  if (englishSentence && scriptTe + scriptHi <= englishCount) return found("en", "strong", englishCount);
  // Telugu or Hindi script with words that are not in the lists above.
  const script = scriptTe + scriptHi;
  if (script) return found(scriptTe >= scriptHi ? "te" : "hi", script >= 2 ? "strong" : "weak", script, mixing > 0, false, true);
  return englishCount ? found("en", "weak", englishCount) : found(null, "none", 0);
}

/** The conversation's language after hearing this. It changes on clear evidence, never on a lone "next" or "KYC". */
export function applyStyle(s: SessionState, d: Detected): Pick<SessionState, "lang" | "mixed"> {
  const keep = { lang: s.lang, mixed: s.mixed };
  if (!d.lang) return keep;
  if (d.strength === "weak" && s.lang) return keep;
  // A language chosen by hand stays; only the amount of English still follows the visitor.
  if (s.langLocked && d.lang !== s.lang) return keep;
  if (d.lang === "en") return { lang: "en", mixed: false };
  // A short reply or question ("avunu", "counter ekkada undi") says too little to undo an established mix.
  const mixed = d.mixed || (d.lang === s.lang && d.evidence < 3 && s.mixed);
  return { lang: d.lang, mixed };
}

/** The language the microphone should be told to expect next. */
export const listenLang = (s: Pick<SessionState, "lang" | "listen" | "langLocked">, preferred: Lang = "en"): Lang =>
  (s.langLocked ? s.lang : s.listen ?? s.lang) ?? preferred;

/**
 * After speech that could not be understood, try the next recogniser. Telugu follows English because
 * in testing the English recogniser handled Hindi far better than longer Telugu sentences.
 */
export const nextListenLang = (heardAs: Lang): Lang => (({ en: "te", te: "hi", hi: "en" }) as const)[heardAs];

/** The first of the device's own languages that is supported, used before anything has been heard. */
export function deviceLang(languages: readonly string[]): Lang {
  for (const l of languages) {
    const base = l.slice(0, 2).toLowerCase();
    if (base === "te" || base === "hi" || base === "en") return base;
  }
  return "en";
}

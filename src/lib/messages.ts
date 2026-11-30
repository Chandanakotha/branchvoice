import type { Lang, Ref, SessionState, Snapshot } from "./types";
import { localize, tcBefore } from "./content-i18n";
import { findService, locationsFor, staffPoint, stepsFor } from "./engine";

/**
 * Every assistant utterance is a localized message rendered at display time, filled from the
 * scanner's configuration. Keys ending in ".s" are shorter versions for "simpler".
 * Nothing here states a bank rule: missing information is reported as missing.
 *
 * "Mix" wording is everyday Telugu or Hindi with the English words people actually use, written in
 * Latin letters so that they are also pronounced as English.
 */
export interface Ctx {
  lang: Lang;
  config: Snapshot;
  /** The visitor is mixing English into Telugu or Hindi. */
  mixed?: boolean;
  /** No language has been detected yet, so greetings are given in all three. */
  open?: boolean;
}

export const ctxFor = (config: Snapshot, s: Pick<SessionState, "lang" | "mixed">): Ctx =>
  ({ config, lang: s.lang ?? "en", mixed: s.mixed, open: !s.lang });

type P = Record<string, string | number>;
type Msg = (p: P, c: Ctx) => string;
type Entry = Record<Lang, string | Msg> & { teMix?: string | Msg; hiMix?: string | Msg };

const pickL = <T,>(c: Ctx, en: T, te: T, hi: T, teMix?: T, hiMix?: T): T =>
  (c.mixed ? ({ en: undefined, te: teMix, hi: hiMix })[c.lang] : undefined) ?? ({ en, te, hi })[c.lang];
/** Configured text, translated when it is unchanged built-in content. */
const x = (c: Ctx, text: string) => localize(text, c.lang, c.mixed);
const dot = (s: string) => { const t = s.trim(); return !t ? "" : /[.!?।]$/.test(t) ? t : `${t}.`; };
const join = (parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");
const list = (c: Ctx, items: string[]) => items.map((i) => x(c, i).replace(/[.।]$/, "")).join("; ");
const svc = (p: P, c: Ctx) => findService(c.config, String(p.id));
const svcName = (p: P, c: Ctx) => x(c, svc(p, c)?.name ?? "");
/** A service name in front of a Hindi postposition. */
const before = (c: Ctx, name: string) => (c.mixed ? x(c, name) : tcBefore(name, c.lang));
const svcBefore = (p: P, c: Ctx) => before(c, svc(p, c)?.name ?? "");

const askStaff = (c: Ctx) => {
  const desk = staffPoint(c.config);
  return desk
    ? pickL(c, `Please ask the staff at ${x(c, desk.name)}.`, `దయచేసి ${x(c, desk.name)} దగ్గర సిబ్బందిని అడగండి.`, `कृपया ${x(c, desk.name)} पर स्टाफ़ से पूछिए।`,
      `Please ${x(c, desk.name)} దగ్గర staff ని అడగండి.`, `Please ${x(c, desk.name)} पर staff से पूछिए।`)
    : pickL(c, "Please ask the branch staff.", "దయచేసి బ్రాంచ్ సిబ్బందిని అడగండి.", "कृपया शाखा के स्टाफ़ से पूछिए।", "Please branch staff ని అడగండి.", "Please branch staff से पूछिए।");
};
const unverified = (p: P, c: Ctx) =>
  svc(p, c)?.reviewed
    ? pickL(c, "Staff will confirm what applies to you.", "మీకు ఏది వర్తిస్తుందో సిబ్బంది కన్ఫర్మ్ చేస్తారు.", "आपके लिए क्या लागू है, स्टाफ़ पक्का करेगा।", "మీకు ఏది apply అవుతుందో staff confirm చేస్తారు.", "आपके लिए क्या apply होता है, staff confirm करेगा।")
    : pickL(c, "This is example information that has not been verified, so please check with staff.", "ఇది ఇంకా చెక్ చేయని ఉదాహరణ సమాచారం. దయచేసి సిబ్బందిని అడిగి కన్ఫర్మ్ చేసుకోండి.", "यह सिर्फ़ उदाहरण जानकारी है, अभी जाँची नहीं गई है, इसलिए स्टाफ़ से पक्का कर लीजिए।",
      "ఇది example information, ఇంకా verify చేయలేదు. Please staff తో check చేసుకోండి.", "यह example information है, अभी verify नहीं हुई है, please staff से check कर लीजिए।");
const sayNext = (c: Ctx) => pickL(c, "Say next when you're ready.", "సిద్ధమైతే తర్వాత అని చెప్పండి.", "तैयार हों तो आगे बोलिए।", "Ready అయితే next అని చెప్పండి.", "Ready हों तो next बोलिए।");

/** "Go to Counter 2. <how to find it> …" for one configured section. */
function placeText(c: Ctx, id: string, simple = false): string {
  const l = c.config.locations.find((v) => v.id === id);
  if (!l) return askStaff(c);
  const name = x(c, l.name);
  const head = pickL(c, `Go to ${name}.`, `${name} కి వెళ్ళండి.`, `${name} पर जाइए।`);
  const photo = l.photo
    ? pickL(c, "Its photo is on your screen.", "దాని ఫోటో మీ స్క్రీన్‌పై ఉంది.", "उसकी फ़ोटो आपकी स्क्रीन पर है।", "దాని photo మీ screen మీద ఉంది.", "उसकी photo आपकी screen पर है।")
    : pickL(c, "I don't have a photo of it.", "దాని ఫోటో నా దగ్గర లేదు.", "उसकी फ़ोटो मेरे पास नहीं है।", "దాని photo నా దగ్గర లేదు.", "उसकी photo मेरे पास नहीं है।");
  if (simple) return join([head, photo]);
  const find = l.howToFind.trim()
    ? dot(x(c, l.howToFind))
    : pickL(c, "I don't have directions to it, so please ask a staff member if you can't see it.", "దారి వివరాలు నా దగ్గర లేవు. కనిపించకపోతే సిబ్బందిని అడగండి.", "रास्ते की जानकारी मेरे पास नहीं है। न दिखे तो किसी स्टाफ़ से पूछिए।",
      "Directions నా దగ్గర లేవు. కనిపించకపోతే staff ని అడగండి.", "Directions मेरे पास नहीं हैं। न दिखे तो staff से पूछिए।");
  return join([head, find, photo, dot(x(c, l.instructions))]);
}

export const M: Record<string, Entry> = {
  welcome: { en: (_p, c) => welcome(c), te: (_p, c) => welcome(c), hi: (_p, c) => welcome(c) },
  say_again: {
    en: (_p, c) => c.open
      ? "Sorry, I didn't catch that. Please say it once more. క్షమించండి, ఇంకోసారి చెప్పండి. माफ़ कीजिए, एक बार फिर बोलिए।"
      : "Sorry, I didn't catch that. Could you say it again?",
    te: "క్షమించండి, సరిగ్గా వినిపించలేదు. దయచేసి ఇంకోసారి చెప్పండి.",
    hi: "माफ़ कीजिए, ठीक से सुनाई नहीं दिया। कृपया एक बार फिर बोलिए।",
    teMix: "Sorry, సరిగ్గా వినిపించలేదు. Please ఇంకోసారి చెప్పండి.",
    hiMix: "Sorry, ठीक से सुनाई नहीं दिया। Please एक बार फिर बोलिए।",
  },
  lang_set: {
    en: "Sure, let's talk in English.", te: "సరే, తెలుగులో మాట్లాడుకుందాం.", hi: "ठीक है, हिंदी में बात करते हैं।",
    teMix: "Sure, తెలుగులో మాట్లాడుకుందాం.", hiMix: "Sure, हिंदी में बात करते हैं।",
  },
  lang_auto: {
    en: "Sure. Just speak, and I'll follow your language.", te: "సరే. మీరు మాట్లాడండి, మీ భాషలోనే జవాబిస్తాను.", hi: "ठीक है। आप बोलिए, मैं आपकी भाषा में जवाब दूँगा।",
    teMix: "Sure. మీరు మాట్లాడండి, మీ language లోనే reply ఇస్తాను.", hiMix: "Sure. आप बोलिए, मैं आपकी language में reply दूँगा।",
  },
  lang_pick: {
    en: "You can choose English, Telugu or Hindi, or Automatic. Or just carry on speaking.",
    te: "English, తెలుగు, हिन्दी లేదా ఆటోమేటిక్ ఎంచుకోవచ్చు. లేదా అలాగే మాట్లాడండి.",
    hi: "आप English, తెలుగు, हिन्दी या ऑटोमैटिक चुन सकते हैं। या बस बोलते रहिए।",
    teMix: "English, తెలుగు, हिन्दी లేదా Automatic select చేయవచ్చు. లేదా అలాగే మాట్లాడండి.",
    hiMix: "आप English, తెలుగు, हिन्दी या Automatic select कर सकते हैं। या बस बोलते रहिए।",
  },

  /* ---------- branch ID ---------- */
  ask_branch: {
    en: "Please tell me the branch ID. You'll find it on the poster next to the QR code.",
    te: "దయచేసి బ్రాంచ్ ఐడీ చెప్పండి. అది QR కోడ్ పక్కన ఉన్న పోస్టర్‌పై ఉంటుంది.",
    hi: "कृपया ब्रांच आईडी बताइए। यह QR कोड के पास वाले पोस्टर पर लिखी है।",
    teMix: "Please branch ID చెప్పండి. అది QR code పక్కన poster మీద ఉంటుంది.",
    hiMix: "Please branch ID बताइए। वो QR code के पास वाले poster पर लिखी है।",
  },
  "ask_branch.s": {
    en: "Say the branch ID slowly, one letter or number at a time.",
    te: "బ్రాంచ్ ఐడీని ఒక్కో అక్షరం, ఒక్కో అంకె నెమ్మదిగా చెప్పండి.",
    hi: "ब्रांच आईडी एक-एक अक्षर और अंक धीरे-धीरे बोलिए।",
    teMix: "Branch ID ని ఒక్కో letter, ఒక్కో number నెమ్మదిగా చెప్పండి.",
    hiMix: "Branch ID का एक-एक letter और number धीरे-धीरे बोलिए।",
  },
  id_where: {
    en: (_p, c) => `You'll find the branch ID on the poster near the QR code. ${askStaff(c)}`,
    te: (_p, c) => `బ్రాంచ్ ఐడీ QR కోడ్ దగ్గర ఉన్న పోస్టర్‌పై ఉంటుంది. ${askStaff(c)}`,
    hi: (_p, c) => `ब्रांच आईडी QR कोड के पास वाले पोस्टर पर छपी है। ${askStaff(c)}`,
    teMix: (_p, c) => `Branch ID QR code దగ్గర poster మీద ఉంటుంది. ${askStaff(c)}`,
    hiMix: (_p, c) => `Branch ID QR code के पास वाले poster पर है। ${askStaff(c)}`,
  },
  confirm_id: {
    en: (p) => `I heard ${p.spoken}. Is that right?`,
    te: (p) => `నాకు వినిపించింది: ${p.spoken}. ఇది సరైనదేనా?`,
    hi: (p) => `मैंने सुना: ${p.spoken}. क्या यह सही है?`,
    teMix: (p) => `నాకు వినిపించింది: ${p.spoken}. ఇది correct ఆ?`,
    hiMix: (p) => `मैंने सुना: ${p.spoken}. क्या ये correct है?`,
  },
  confirm_unclear: {
    en: (p) => `Please say yes if ${p.spoken} is right, or no to try again.`,
    te: (p) => `${p.spoken} సరైనదైతే అవును అని, మళ్ళీ చెప్పాలంటే కాదు అని చెప్పండి.`,
    hi: (p) => `अगर ${p.spoken} सही है तो हाँ बोलिए, दोबारा बताना हो तो नहीं बोलिए।`,
    teMix: (p) => `${p.spoken} correct అయితే yes అని, మళ్ళీ చెప్పాలంటే no అని చెప్పండి.`,
    hiMix: (p) => `अगर ${p.spoken} correct है तो yes बोलिए, दोबारा बताना हो तो no बोलिए।`,
  },
  id_unclear: {
    en: "Sorry, I couldn't hear that clearly. Could you say the branch ID again, slowly?",
    te: "క్షమించండి, స్పష్టంగా వినిపించలేదు. బ్రాంచ్ ఐడీని నెమ్మదిగా మళ్ళీ చెబుతారా?",
    hi: "माफ़ कीजिए, साफ़ सुनाई नहीं दिया। ब्रांच आईडी धीरे-धीरे फिर से बताइए।",
    teMix: "Sorry, clear గా వినిపించలేదు. Branch ID ని నెమ్మదిగా మళ్ళీ చెబుతారా?",
    hiMix: "Sorry, clear सुनाई नहीं दिया। Branch ID धीरे-धीरे फिर से बताइए।",
  },
  id_wrong: {
    en: (p) => `${p.spoken} does not match this branch's ID. Please check the poster and try once more.`,
    te: (p) => `${p.spoken} ఈ శాఖ ఐడీతో సరిపోలడం లేదు. పోస్టర్ చూసి మరోసారి చెప్పండి.`,
    hi: (p) => `${p.spoken} इस शाखा की आईडी से मेल नहीं खाती। पोस्टर देखकर एक बार फिर बताइए।`,
    teMix: (p) => `${p.spoken} ఈ branch ID తో match కావడం లేదు. Poster చూసి మళ్ళీ చెప్పండి.`,
    hiMix: (p) => `${p.spoken} इस branch ID से match नहीं हो रही। Poster देखकर फिर बताइए।`,
  },
  id_many_tries: {
    en: (_p, c) => `You can also type the ID in the box below. ${askStaff(c)}`,
    te: (_p, c) => `కింద బాక్స్‌లో ఐడీ టైప్ కూడా చేయవచ్చు. ${askStaff(c)}`,
    hi: (_p, c) => `आप नीचे बॉक्स में आईडी टाइप भी कर सकते हैं। ${askStaff(c)}`,
    teMix: (_p, c) => `కింద box లో ID type కూడా చేయవచ్చు. ${askStaff(c)}`,
    hiMix: (_p, c) => `आप नीचे box में ID type भी कर सकते हैं। ${askStaff(c)}`,
  },
  id_retry: {
    en: "No problem. Please say the branch ID once more, slowly.", te: "పర్వాలేదు. బ్రాంచ్ ఐడీని నెమ్మదిగా మరోసారి చెప్పండి.", hi: "कोई बात नहीं। ब्रांच आईडी एक बार फिर धीरे से बताइए।",
    teMix: "No problem. Branch ID ని నెమ్మదిగా ఇంకోసారి చెప్పండి.", hiMix: "No problem. Branch ID एक बार फिर धीरे से बताइए।",
  },
  branch_ok: {
    en: (_p, c) => `Thank you. You're at ${c.config.branch.name}.`,
    te: (_p, c) => `ధన్యవాదాలు. మీరు ${c.config.branch.name}లో ఉన్నారు.`,
    hi: (_p, c) => `धन्यवाद। आप ${c.config.branch.name} में हैं।`,
    teMix: (_p, c) => `Thank you. మీరు ${c.config.branch.name} లో ఉన్నారు.`,
    hiMix: (_p, c) => `Thank you. आप ${c.config.branch.name} में हैं।`,
  },

  /* ---------- what do you need ---------- */
  ask_need: {
    en: (_p, c) => `How can I help you today? For example, you can say “${examples(c, "” or “")}”.`,
    te: (_p, c) => `ఈరోజు మీకు ఏ బ్యాంకు పని ఉంది? ఉదాహరణకు “${examples(c, "” లేదా “")}” అని చెప్పవచ్చు.`,
    hi: (_p, c) => `आज आपको बैंक में क्या काम है? जैसे, आप “${examples(c, "” या “")}” बोल सकते हैं।`,
    teMix: (_p, c) => `ఈరోజు మీకు ఏ bank work ఉంది? Example కి “${examples(c, "” లేదా “")}” అని చెప్పవచ్చు.`,
    hiMix: (_p, c) => `आज आपको bank में क्या काम है? जैसे, आप “${examples(c, "” या “")}” बोल सकते हैं।`,
  },
  "ask_need.s": {
    en: "What do you need? You can tap one of the services.", te: "మీకు ఏం కావాలి? ఒక సేవను నొక్కవచ్చు.", hi: "आपको क्या काम है? कोई सेवा दबा भी सकते हैं।",
    teMix: "మీకు ఏం కావాలి? ఒక service ని tap చేయవచ్చు.", hiMix: "आपको क्या चाहिए? कोई service tap भी कर सकते हैं।",
  },
  need_unclear: {
    en: (_p, c) => `Sorry, I didn't get that. Try saying “${examples(c, "” or “")}”, or tap a service.`,
    te: (_p, c) => `క్షమించండి, అర్థం కాలేదు. “${examples(c, "” లేదా “")}” అని చెప్పి చూడండి, లేదా సేవను నొక్కండి.`,
    hi: (_p, c) => `माफ़ कीजिए, समझ नहीं आया। “${examples(c, "” या “")}” बोलकर देखिए, या कोई सेवा दबाइए।`,
    teMix: (_p, c) => `Sorry, అర్థం కాలేదు. “${examples(c, "” లేదా “")}” అని try చేయండి, లేదా service tap చేయండి.`,
    hiMix: (_p, c) => `Sorry, समझ नहीं आया। “${examples(c, "” या “")}” बोलकर try कीजिए, या कोई service tap कीजिए।`,
  },
  which_service: {
    en: "Sure. Which service is this for? Say its name, or tap it.", te: "సరే. ఇది ఏ బ్యాంకు పని గురించి? పేరు చెప్పండి లేదా నొక్కండి.", hi: "ज़रूर। यह किस काम के बारे में है? उसका नाम बोलिए या दबाइए।",
    teMix: "Sure. ఇది ఏ service కోసం? Name చెప్పండి లేదా tap చేయండి.", hiMix: "Sure. ये किस service के लिए है? Name बोलिए या tap कीजिए।",
  },
  choose: {
    en: (p, c) => `Just to check, do you mean ${options(p, c, " or ")}?`,
    te: (p, c) => `ఒక్కసారి చెప్పండి, మీకు ఏది కావాలి: ${options(p, c, " లేదా ")}?`,
    hi: (p, c) => `ज़रा बताइए, आप कौन-सा चाहते हैं: ${options(p, c, " या ")}?`,
    teMix: (p, c) => `ఒక్కసారి confirm చేయండి, మీకు ఏది కావాలి: ${options(p, c, " లేదా ")}?`,
    hiMix: (p, c) => `ज़रा confirm कीजिए, आपको कौन-सा चाहिए: ${options(p, c, " या ")}?`,
  },
  switch_ask: {
    en: (p, c) => `Would you like to switch to ${svcName(p, c)}? Please say yes or no.`,
    te: (p, c) => `${svcName(p, c)} కి మారమంటారా? అవును లేదా కాదు అని చెప్పండి.`,
    hi: (p, c) => `क्या ${svcBefore(p, c)} पर चलें? हाँ या नहीं बोलिए।`,
    teMix: (p, c) => `${svcName(p, c)} కి switch చేయమంటారా? Yes లేదా no చెప్పండి.`,
    hiMix: (p, c) => `क्या ${svcName(p, c)} पर switch करें? Yes या no बोलिए।`,
  },
  about: {
    en: (p, c) => `Sure, this is for ${svcName(p, c)}.`, te: (p, c) => `సరే, ఇది ${svcName(p, c)} కోసం.`, hi: (p, c) => `ठीक है, यह ${svcBefore(p, c)} के लिए है।`,
    teMix: (p, c) => `Sure, ఇది ${svcName(p, c)} కోసం.`, hiMix: (p, c) => `Sure, ये ${svcName(p, c)} के लिए है।`,
  },

  /* ---------- service steps ---------- */
  overview: {
    en: (p, c) => overview(p, c),
    te: (p, c) => overview(p, c),
    hi: (p, c) => overview(p, c),
  },
  "overview.s": {
    en: (p, c) => `This is about ${svcName(p, c)}. ${sayNext(c)}`,
    te: (p, c) => `ఇది ${svcName(p, c)} గురించి. ${sayNext(c)}`,
    hi: (p, c) => `यह ${svcBefore(p, c)} के बारे में है। ${sayNext(c)}`,
    teMix: (p, c) => `ఇది ${svcName(p, c)} గురించి. ${sayNext(c)}`,
    hiMix: (p, c) => `ये ${svcName(p, c)} के बारे में है। ${sayNext(c)}`,
  },
  documents: {
    en: (p, c) => documents(p, c, false),
    te: (p, c) => documents(p, c, false),
    hi: (p, c) => documents(p, c, false),
  },
  "documents.s": {
    en: (p, c) => documents(p, c, true),
    te: (p, c) => documents(p, c, true),
    hi: (p, c) => documents(p, c, true),
  },
  form: { en: (p, c) => form(p, c), te: (p, c) => form(p, c), hi: (p, c) => form(p, c) },
  field: { en: (p, c) => field(p, c, false), te: (p, c) => field(p, c, false), hi: (p, c) => field(p, c, false) },
  "field.s": { en: (p, c) => field(p, c, true), te: (p, c) => field(p, c, true), hi: (p, c) => field(p, c, true) },
  location: { en: (p, c) => location(p, c, false), te: (p, c) => location(p, c, false), hi: (p, c) => location(p, c, false) },
  "location.s": { en: (p, c) => location(p, c, true), te: (p, c) => location(p, c, true), hi: (p, c) => location(p, c, true) },
  complete: {
    en: (p, c) => `That's everything for ${svcName(p, c)}. Your checklist is on the screen. Can I help with anything else?`,
    te: (p, c) => `${svcName(p, c)} వివరాలు అయిపోయాయి. మీ జాబితా స్క్రీన్‌పై ఉంది. ఇంకేమైనా సహాయం కావాలా?`,
    hi: (p, c) => `${svcBefore(p, c)} की पूरी जानकारी हो गई। आपकी सूची स्क्रीन पर है। क्या और कोई मदद चाहिए?`,
    teMix: (p, c) => `${svcName(p, c)} details అయిపోయాయి. మీ checklist screen మీద ఉంది. ఇంకేమైనా help కావాలా?`,
    hiMix: (p, c) => `${svcName(p, c)} की पूरी details हो गईं। आपकी checklist screen पर है। और कोई help चाहिए?`,
  },

  /* ---------- answers ---------- */
  place: { en: (p, c) => placeText(c, String(p.loc)), te: (p, c) => placeText(c, String(p.loc)), hi: (p, c) => placeText(c, String(p.loc)) },
  place_missing: {
    en: (p, c) => `I don't have ${p.name} listed for this branch. ${askStaff(c)}`,
    te: (p, c) => `ఈ శాఖలో ${p.name} వివరాలు నా దగ్గర లేవు. ${askStaff(c)}`,
    hi: (p, c) => `इस शाखा में ${p.name} की जानकारी मेरे पास नहीं है। ${askStaff(c)}`,
    teMix: (p, c) => `ఈ branch లో ${p.name} details నా దగ్గర లేవు. ${askStaff(c)}`,
    hiMix: (p, c) => `इस branch में ${p.name} की details मेरे पास नहीं हैं। ${askStaff(c)}`,
  },
  faq: { en: (p, c) => faqText(p, c), te: (p, c) => faqText(p, c), hi: (p, c) => faqText(p, c) },
  doc_info: {
    en: (p, c) => { const d = doc(p, c); return join([`This service asks for: ${dot(x(c, d?.name ?? ""))}`, dot(x(c, d?.note ?? "")), `If you don't have it, I don't know what else would be accepted. ${askStaff(c)}`]); },
    te: (p, c) => { const d = doc(p, c); return join([`ఈ సేవకు అవసరమైనది: ${dot(x(c, d?.name ?? ""))}`, dot(x(c, d?.note ?? "")), `అది లేకపోతే, ఇంకేం అంగీకరిస్తారో నాకు తెలియదు. ${askStaff(c)}`]); },
    hi: (p, c) => { const d = doc(p, c); return join([`इस काम के लिए चाहिए: ${dot(x(c, d?.name ?? ""))}`, dot(x(c, d?.note ?? "")), `यह न हो तो और क्या चलेगा, यह मुझे नहीं पता। ${askStaff(c)}`]); },
    teMix: (p, c) => { const d = doc(p, c); return join([`ఈ service కి కావాల్సింది: ${dot(x(c, d?.name ?? ""))}`, dot(x(c, d?.note ?? "")), `అది లేకపోతే ఇంకేం accept చేస్తారో నాకు తెలియదు. ${askStaff(c)}`]); },
    hiMix: (p, c) => { const d = doc(p, c); return join([`इस service के लिए चाहिए: ${dot(x(c, d?.name ?? ""))}`, dot(x(c, d?.note ?? "")), `ये न हो तो और क्या accept होगा, मुझे नहीं पता। ${askStaff(c)}`]); },
  },
  hours: {
    en: (_p, c) => c.config.branch.hours ? `The working hours are ${dot(c.config.branch.hours)}` : `I don't have the working hours for this branch. ${askStaff(c)}`,
    te: (_p, c) => c.config.branch.hours ? `పని వేళలు: ${dot(c.config.branch.hours)}` : `ఈ శాఖ పని వేళలు నా దగ్గర లేవు. ${askStaff(c)}`,
    hi: (_p, c) => c.config.branch.hours ? `काम का समय है: ${dot(c.config.branch.hours)}` : `इस शाखा का समय मेरे पास नहीं है। ${askStaff(c)}`,
    teMix: (_p, c) => c.config.branch.hours ? `Working hours: ${dot(c.config.branch.hours)}` : `ఈ branch timings నా దగ్గర లేవు. ${askStaff(c)}`,
    hiMix: (_p, c) => c.config.branch.hours ? `Working hours हैं: ${dot(c.config.branch.hours)}` : `इस branch की timing मेरे पास नहीं है। ${askStaff(c)}`,
  },
  branchAddress: {
    en: (_p, c) => `This is ${c.config.branch.name}: ${addressOf(c)}.`,
    te: (_p, c) => `ఇది ${c.config.branch.name}: ${addressOf(c)}.`,
    hi: (_p, c) => `यह ${c.config.branch.name} है: ${addressOf(c)}।`,
  },
  contact: {
    en: (_p, c) => c.config.branch.contact ? `You can contact the branch on ${dot(c.config.branch.contact)}` : `I don't have contact details for this branch. ${askStaff(c)}`,
    te: (_p, c) => c.config.branch.contact ? `శాఖ సంప్రదింపు: ${dot(c.config.branch.contact)}` : `ఈ శాఖ సంప్రదింపు వివరాలు నా దగ్గర లేవు. ${askStaff(c)}`,
    hi: (_p, c) => c.config.branch.contact ? `शाखा का संपर्क है: ${dot(c.config.branch.contact)}` : `इस शाखा का संपर्क मेरे पास नहीं है। ${askStaff(c)}`,
    teMix: (_p, c) => c.config.branch.contact ? `Branch contact: ${dot(c.config.branch.contact)}` : `ఈ branch contact details నా దగ్గర లేవు. ${askStaff(c)}`,
    hiMix: (_p, c) => c.config.branch.contact ? `Branch का contact है: ${dot(c.config.branch.contact)}` : `इस branch की contact details मेरे पास नहीं हैं। ${askStaff(c)}`,
  },
  privacy: {
    en: "For your safety, I hid that private number or password. Please never share your OTP, PIN or password with anyone.",
    te: "మీ భద్రత కోసం ఆ ప్రైవేట్ నంబర్ లేదా పాస్‌వర్డ్‌ను దాచాను. మీ OTP, PIN లేదా పాస్‌వర్డ్ ఎవరికీ చెప్పకండి.",
    hi: "आपकी सुरक्षा के लिए मैंने वह निजी नंबर या पासवर्ड छिपा दिया है। अपना OTP, PIN या पासवर्ड किसी को न बताएँ।",
    teMix: "మీ safety కోసం ఆ private number లేదా password ని hide చేశాను. మీ OTP, PIN లేదా password ఎవరికీ చెప్పకండి.",
    hiMix: "आपकी safety के लिए मैंने वो private number या password hide कर दिया है। अपना OTP, PIN या password किसी को न बताएँ।",
  },
  safety: {
    en: "Please remember, never share your OTP, PIN or password with anyone, even someone who says they're from the bank.",
    te: "గుర్తుంచుకోండి, మీ OTP, PIN లేదా పాస్‌వర్డ్ ఎవరికీ చెప్పకండి, బ్యాంక్ నుండి అని చెప్పినా సరే.",
    hi: "याद रखिए, अपना OTP, PIN या पासवर्ड किसी को न बताएँ, चाहे कोई ख़ुद को बैंक वाला बताए।",
    teMix: "గుర్తుంచుకోండి, మీ OTP, PIN లేదా password ఎవరికీ చెప్పకండి, bank నుండి అని చెప్పినా సరే.",
    hiMix: "याद रखिए, अपना OTP, PIN या password किसी को न बताएँ, चाहे कोई खुद को bank वाला बताए।",
  },
  unavailable: {
    en: (p, c) => `I don't have information about ${x(c, String(p.name))} at this branch. ${askStaff(c)}`,
    te: (p, c) => `ఈ శాఖలో ${x(c, String(p.name))} గురించి నా దగ్గర సమాచారం లేదు. ${askStaff(c)}`,
    hi: (p, c) => `इस शाखा में ${before(c, String(p.name))} की जानकारी मेरे पास नहीं है। ${askStaff(c)}`,
    teMix: (p, c) => `ఈ branch లో ${x(c, String(p.name))} గురించి information నా దగ్గర లేదు. ${askStaff(c)}`,
    hiMix: (p, c) => `इस branch में ${x(c, String(p.name))} की information मेरे पास नहीं है। ${askStaff(c)}`,
  },
  no_step: {
    en: (p, c) => `I don't have that information for ${svcName(p, c)}. ${askStaff(c)}`,
    te: (p, c) => `${svcName(p, c)} కోసం ఆ సమాచారం నా దగ్గర లేదు. ${askStaff(c)}`,
    hi: (p, c) => `${svcBefore(p, c)} के लिए यह जानकारी मेरे पास नहीं है। ${askStaff(c)}`,
    teMix: (p, c) => `${svcName(p, c)} కి ఆ information నా దగ్గర లేదు. ${askStaff(c)}`,
    hiMix: (p, c) => `${svcName(p, c)} के लिए वो information मेरे पास नहीं है। ${askStaff(c)}`,
  },
  unknown: {
    en: (_p, c) => `Sorry, I don't have that information for this branch. ${askStaff(c)}`,
    te: (_p, c) => `క్షమించండి, ఈ శాఖకు సంబంధించి ఆ సమాచారం నా దగ్గర లేదు. ${askStaff(c)}`,
    hi: (_p, c) => `माफ़ कीजिए, इस शाखा के लिए यह जानकारी मेरे पास नहीं है। ${askStaff(c)}`,
    teMix: (_p, c) => `Sorry, ఈ branch కి ఆ information నా దగ్గర లేదు. ${askStaff(c)}`,
    hiMix: (_p, c) => `Sorry, इस branch के लिए वो information मेरे पास नहीं है। ${askStaff(c)}`,
  },

  /* ---------- global ---------- */
  human: {
    en: (_p, c) => { const d = staffPoint(c.config); return join(["Okay. A staff member can help you in person.", d ? placeText(c, d.id) : "Please ask any staff member.", "Say continue when you want to come back."]); },
    te: (_p, c) => { const d = staffPoint(c.config); return join(["సరే. సిబ్బంది మీకు నేరుగా సహాయం చేస్తారు.", d ? placeText(c, d.id) : "ఏ సిబ్బందినైనా అడగండి.", "తిరిగి రావాలంటే కొనసాగించు అని చెప్పండి."]); },
    hi: (_p, c) => { const d = staffPoint(c.config); return join(["ठीक है। स्टाफ़ आपकी सीधे मदद करेगा।", d ? placeText(c, d.id) : "किसी भी स्टाफ़ से पूछिए।", "वापस आना हो तो आगे बोलिए।"]); },
    teMix: (_p, c) => { const d = staffPoint(c.config); return join(["Sure. Staff మీకు direct గా help చేస్తారు.", d ? placeText(c, d.id) : "ఎవరైనా staff ని అడగండి.", "తిరిగి రావాలంటే continue అని చెప్పండి."]); },
    hiMix: (_p, c) => { const d = staffPoint(c.config); return join(["Sure. Staff आपकी direct help करेंगे।", d ? placeText(c, d.id) : "किसी भी staff से पूछिए।", "वापस आना हो तो continue बोलिए।"]); },
  },
  resume: {
    en: "Shall we carry on where we left off?", te: "మనం ఆపిన చోటు నుండి కొనసాగిద్దామా?", hi: "क्या हम वहीं से आगे बढ़ें जहाँ रुके थे?",
    teMix: "ఆపిన చోటు నుండి continue చేద్దామా?", hiMix: "जहाँ रुके थे वहीं से continue करें?",
  },
  back_to: { en: "Okay, let's carry on.", te: "సరే, కొనసాగిద్దాం.", hi: "ठीक है, वहीं से आगे बढ़ते हैं।", teMix: "Okay, continue చేద్దాం.", hiMix: "Okay, continue करते हैं।" },
  anything_else: { en: "Can I help with anything else?", te: "ఇంకేమైనా సహాయం కావాలా?", hi: "क्या और कोई मदद चाहिए?", teMix: "ఇంకేమైనా help కావాలా?", hiMix: "और कोई help चाहिए?" },
  already: {
    en: "We're on that already. Let's carry on.", te: "మనం అదే చూస్తున్నాం. కొనసాగిద్దాం.", hi: "हम इसी पर हैं। आगे बढ़ते हैं।",
    teMix: "మనం అదే చూస్తున్నాం. Continue చేద్దాం.", hiMix: "हम उसी पर हैं। Continue करते हैं।",
  },
  not_sure: {
    en: "Sorry, I didn't catch that. Could you say it again in a few words?", te: "క్షమించండి, అర్థం కాలేదు. కొన్ని మాటల్లో మళ్ళీ చెబుతారా?", hi: "माफ़ कीजिए, समझ नहीं आया। थोड़े शब्दों में फिर से बताइए।",
    teMix: "Sorry, అర్థం కాలేదు. కొన్ని words లో మళ్ళీ చెబుతారా?", hiMix: "Sorry, समझ नहीं आया। थोड़े words में फिर से बताइए।",
  },
  step_hint: {
    en: "You can say next or back, or ask me a question.", te: "తర్వాత లేదా వెనక్కి అని చెప్పవచ్చు, లేదా ప్రశ్న అడగవచ్చు.", hi: "आप आगे या पीछे बोल सकते हैं, या सवाल पूछ सकते हैं।",
    teMix: "Next లేదా back అని చెప్పవచ్చు, లేదా question అడగవచ్చు.", hiMix: "आप next या back बोल सकते हैं, या question पूछ सकते हैं।",
  },
  at_start: {
    en: "We're at the first step already.", te: "మనం ఇప్పటికే మొదటి దశలో ఉన్నాం.", hi: "आप पहले से ही पहले चरण पर हैं।",
    teMix: "మనం ఇప్పటికే first step లో ఉన్నాం.", hiMix: "आप पहले से ही first step पर हैं।",
  },
  restart_confirm: {
    en: "Would you like to start again from the beginning? Please say yes or no.", te: "మళ్ళీ మొదటి నుండి మొదలుపెట్టమంటారా? అవును లేదా కాదు అని చెప్పండి.", hi: "क्या आप शुरू से दोबारा करना चाहते हैं? हाँ या नहीं बोलिए।",
    teMix: "మళ్ళీ start నుండి మొదలుపెట్టమంటారా? Yes లేదా no చెప్పండి.", hiMix: "क्या आप शुरू से restart करना चाहते हैं? Yes या no बोलिए।",
  },
  restart_cancel: { en: "Okay, we'll carry on.", te: "సరే, కొనసాగిద్దాం.", hi: "ठीक है, आगे बढ़ते हैं।", teMix: "Okay, continue చేద్దాం.", hiMix: "Okay, continue करते हैं।" },
  bye: {
    en: "Thanks for coming in. If you need anything else, just speak or type below.", te: "వచ్చినందుకు ధన్యవాదాలు. ఇంకేమైనా కావాలంటే మాట్లాడండి లేదా టైప్ చేయండి.", hi: "आने के लिए धन्यवाद। और कुछ चाहिए तो बोलिए या टाइप कीजिए।",
    teMix: "Visit చేసినందుకు thank you. ఇంకేమైనా కావాలంటే మాట్లాడండి లేదా type చేయండి.", hiMix: "Visit करने के लिए thank you. और कुछ चाहिए तो बोलिए या type कीजिए।",
  },
  help_desk: {
    en: "No problem, I'm at the Help Desk. Just tell me what you want to do, in your own words. For example: open an account, KYC, change your address or mobile number, a passbook, or a debit card or PIN problem. You can also tap a service below.",
    te: "పర్వాలేదు, నేను హెల్ప్ డెస్క్ దగ్గర ఉన్నాను. మీరు ఏం చేయాలనుకుంటున్నారో మీ మాటల్లో చెప్పండి. ఉదాహరణకు: కొత్త ఖాతా, కేవైసీ, చిరునామా లేదా మొబైల్ నంబర్ మార్పు, పాస్‌బుక్, లేదా డెబిట్ కార్డ్, పిన్ సమస్య. కింద ఒక సేవను నొక్కవచ్చు కూడా.",
    hi: "कोई बात नहीं, मैं हेल्प डेस्क पर हूँ। आप क्या करना चाहते हैं, अपने शब्दों में बताइए। जैसे: नया खाता, केवाईसी, पता या मोबाइल नंबर बदलना, पासबुक, या डेबिट कार्ड या पिन की समस्या। नीचे कोई सेवा दबा भी सकते हैं।",
    teMix: "పర్వాలేదు, నేను Help Desk దగ్గర ఉన్నాను. మీరు ఏం చేయాలనుకుంటున్నారో మీ మాటల్లో చెప్పండి. Example: new account, KYC, address లేదా mobile number change, passbook, లేదా debit card, PIN problem. కింద ఒక service ని tap కూడా చేయవచ్చు.",
    hiMix: "कोई बात नहीं, मैं Help Desk पर हूँ। आप क्या करना चाहते हैं, अपने words में बताइए। जैसे: new account, KYC, address या mobile number change, passbook, या debit card, PIN problem. नीचे कोई service tap भी कर सकते हैं।",
  },
  capabilities: {
    en: "I can explain the documents, show you the form and how to fill it, and point you to the right counter. You can also say repeat, simpler, back, or talk to staff.",
    te: "అవసరమైన డాక్యుమెంట్లు, ఫారం, దాన్ని నింపే విధానం, ఏ కౌంటర్‌కి వెళ్ళాలో చెప్పగలను. మళ్ళీ, సులభంగా, వెనక్కి, సిబ్బంది అని కూడా చెప్పవచ్చు.",
    hi: "मुझसे दस्तावेज़, फ़ॉर्म, उसे भरने का तरीका और सही काउंटर पूछ सकते हैं। दोबारा, आसान, पीछे या स्टाफ़ भी बोल सकते हैं।",
    teMix: "Documents, form, దాన్ని fill చేసే విధానం, ఏ counter కి వెళ్ళాలో చెప్పగలను. Repeat, simple, back, staff అని కూడా చెప్పవచ్చు.",
    hiMix: "मुझसे documents, form, उसे fill करने का तरीका और सही counter पूछ सकते हैं। Repeat, simple, back या staff भी बोल सकते हैं।",
  },
};

/** The first words spoken. Nobody is asked to choose a language: they are invited to speak in their own. */
function welcome(c: Ctx) {
  const where = `${c.config.bank.name}, ${c.config.branch.name}`;
  const id = c.config.requireBranchId;
  const en = `Welcome to ${where}. ${id ? "Please tell me the branch ID." : "Just tell me what you need."}`;
  const te = id ? "బ్రాంచ్ ఐడీ చెప్పండి." : "మీకు ఏం కావాలో చెప్పండి.";
  const hi = id ? "ब्रांच आईडी बताइए।" : "आपको क्या काम है, बताइए।";
  if (c.open) return `${en} ${te} ${hi}`;
  return pickL(c, en, `${where} కి స్వాగతం. ${te}`, `${where} में आपका स्वागत है। ${hi}`,
    `${where} కి welcome. ${id ? "Branch ID చెప్పండి." : "మీకు ఏం help కావాలో చెప్పండి."}`, `${where} में welcome. ${id ? "Branch ID बताइए।" : "आपको क्या help चाहिए, बताइए।"}`);
}

function examples(c: Ctx, sep: string) {
  const names = c.config.services.filter((s) => s.key !== "other").slice(0, 2).map((s) => x(c, s.name));
  return names.join(sep) || x(c, c.config.services[0]?.name ?? "");
}
const options = (p: P, c: Ctx, sep: string) => String(p.ids).split(",").map((id) => x(c, findService(c.config, id)?.name ?? "")).filter(Boolean).join(sep);
const addressOf = (c: Ctx) => { const b = c.config.branch; return [b.address, b.city, b.state, b.pin].filter(Boolean).join(", "); };
const doc = (p: P, c: Ctx) => svc(p, c)?.documents.find((d) => d.id === p.doc);

function overview(p: P, c: Ctx) {
  const s = svc(p, c);
  if (!s) return askStaff(c);
  const empty = !s.instructions.length && !s.details.trim() && !s.requirements.length;
  const steps = stepsFor(s);
  const ahead = {
    documents: pickL(c, "Say next, and I'll tell you what to bring.", "తర్వాత అని చెప్పండి, ఏం తీసుకురావాలో చెబుతాను.", "आगे बोलिए, फिर साथ लाने की चीज़ें सुनिए।", "Next అని చెప్పండి, ఏ documents తేవాలో చెబుతాను.", "Next बोलिए, फिर बताता हूँ कौन-से documents लाने हैं।"),
    form: pickL(c, "Say next to see the form.", "ఫారం చూడటానికి తర్వాత అని చెప్పండి.", "फ़ॉर्म देखने के लिए आगे बोलिए।", "Form చూడటానికి next అని చెప్పండి.", "Form देखने के लिए next बोलिए।"),
    location: pickL(c, "Say next, and I'll show you where to go.", "తర్వాత అని చెప్పండి, ఎక్కడికి వెళ్ళాలో చూపిస్తాను.", "कहाँ जाना है, यह जानने के लिए आगे बोलिए।", "Next అని చెప్పండి, ఏ counter కి వెళ్ళాలో చూపిస్తాను.", "Next बोलिए, फिर बताता हूँ किस counter पर जाना है।"),
  }[steps[1] as "documents" | "form" | "location"];
  return join([
    pickL(c, `Sure, I can help with ${x(c, s.name)}.`, `సరే, ${x(c, s.name)} గురించి చెబుతాను.`, `ज़रूर, ${before(c, s.name)} में मदद करते हैं।`, `Sure, ${x(c, s.name)} కి help చేస్తాను.`, `Sure, ${x(c, s.name)} में help करता हूँ।`),
    empty && pickL(c, `I don't have the steps for this at this branch. ${askStaff(c)}`, `ఈ శాఖలో దీని విధానం నా దగ్గర లేదు. ${askStaff(c)}`, `इस शाखा में इसका तरीका मेरे पास नहीं है। ${askStaff(c)}`, `ఈ branch లో దీని process నా దగ్గర లేదు. ${askStaff(c)}`, `इस branch में इसका process मेरे पास नहीं है। ${askStaff(c)}`),
    dot(x(c, s.details)),
    s.instructions.map((i) => dot(x(c, i))).join(" "),
    s.requirements.length > 0 && pickL(c, `Also remember: ${dot(list(c, s.requirements))}`, `ఇది కూడా గుర్తుంచుకోండి: ${dot(list(c, s.requirements))}`, `यह भी ध्यान रखें: ${dot(list(c, s.requirements))}`, `ఇది కూడా remember చేసుకోండి: ${dot(list(c, s.requirements))}`, `ये भी ध्यान रखें: ${dot(list(c, s.requirements))}`),
    c.config.bank.notes && pickL(c, `A note from the bank: ${dot(c.config.bank.notes)}`, `బ్యాంక్ సూచన: ${dot(c.config.bank.notes)}`, `बैंक की सूचना: ${dot(c.config.bank.notes)}`, `Bank note: ${dot(c.config.bank.notes)}`, `Bank का note: ${dot(c.config.bank.notes)}`),
    // Said once per visit to a service: with the documents, or here when there are none.
    !empty && !steps.includes("documents") && unverified(p, c),
    ahead,
  ]);
}

function documents(p: P, c: Ctx, simple: boolean) {
  const s = svc(p, c);
  if (!s) return askStaff(c);
  if (s.mode === "info" || !s.documentsRequired) {
    return pickL(c, `There are no documents listed for ${x(c, s.name)}. ${askStaff(c)}`, `${x(c, s.name)} కోసం డాక్యుమెంట్లు ఏవీ ఇవ్వలేదు. ${askStaff(c)}`, `${before(c, s.name)} के लिए कोई दस्तावेज़ नहीं लिखा है। ${askStaff(c)}`, `${x(c, s.name)} కి documents ఏవీ list చేయలేదు. ${askStaff(c)}`, `${x(c, s.name)} के लिए कोई documents list में नहीं हैं। ${askStaff(c)}`);
  }
  if (!s.documents.length) {
    return pickL(c, `I don't have the document list for ${x(c, s.name)}. ${askStaff(c)}`, `${x(c, s.name)} డాక్యుమెంట్ల లిస్ట్ నా దగ్గర లేదు. ${askStaff(c)}`, `${before(c, s.name)} के दस्तावेज़ों की सूची मेरे पास नहीं है। ${askStaff(c)}`, `${x(c, s.name)} documents list నా దగ్గర లేదు. ${askStaff(c)}`, `${x(c, s.name)} की documents list मेरे पास नहीं है। ${askStaff(c)}`);
  }
  const items = s.documents.map((d) => x(c, d.name) + (!simple && d.note ? ` — ${x(c, d.note)}` : "")).join("; ");
  return join([
    pickL(c, `For ${x(c, s.name)}, please bring: ${dot(items)}`, `${x(c, s.name)} కోసం తీసుకురావాల్సినవి: ${dot(items)}`, `${before(c, s.name)} के लिए लाइए: ${dot(items)}`, `${x(c, s.name)} కోసం ఈ documents తీసుకురండి: ${dot(items)}`, `${x(c, s.name)} के लिए ये documents लाइए: ${dot(items)}`),
    !simple && unverified(p, c),
  ]);
}

function form(p: P, c: Ctx) {
  const s = svc(p, c);
  if (!s) return askStaff(c);
  const name = s.formName ? x(c, s.formName) : null;
  const filled = !!s.filledForm || s.sampleFields.length > 0;
  return join([
    name
      ? pickL(c, `You'll need the ${dot(name)}`, `మీకు కావలసిన ఫారం: ${dot(name)}`, `आपको यह फ़ॉर्म चाहिए: ${dot(name)}`, `మీకు ఈ form కావాలి: ${dot(name)}`, `आपको ये form चाहिए: ${dot(name)}`)
      : pickL(c, `I don't have the name of the form. ${askStaff(c)}`, `ఫారం పేరు నా దగ్గర లేదు. ${askStaff(c)}`, `फ़ॉर्म का नाम मेरे पास नहीं है। ${askStaff(c)}`, `Form name నా దగ్గర లేదు. ${askStaff(c)}`, `Form का name मेरे पास नहीं है। ${askStaff(c)}`),
    s.blankForm && pickL(c, "A blank copy is on your screen.", "ఖాళీ ఫారం మీ స్క్రీన్‌పై ఉంది.", "खाली फ़ॉर्म आपकी स्क्रीन पर है।", "Blank form మీ screen మీద ఉంది.", "Blank form आपकी screen पर है।"),
    filled && pickL(c, "There's also a filled sample. Its details are made up, so write your own.", "నింపిన నమూనా కూడా ఉంది. అందులోని వివరాలు ఊహాజనితం, మీ వివరాలే రాయండి.", "भरा हुआ नमूना भी है। उसकी जानकारी काल्पनिक है, आप अपनी लिखिए।", "Filled sample కూడా ఉంది. అందులో details నిజమైనవి కావు, మీ details రాయండి.", "Filled sample भी है। उसकी details असली नहीं हैं, आप अपनी details लिखिए।"),
    !s.blankForm && !filled && pickL(c, `No sample of this form has been added. ${askStaff(c)}`, `ఈ ఫారం నమూనా జోడించలేదు. ${askStaff(c)}`, `इस फ़ॉर्म का नमूना नहीं जोड़ा गया है। ${askStaff(c)}`, `ఈ form sample add చేయలేదు. ${askStaff(c)}`, `इस form का sample add नहीं किया गया है। ${askStaff(c)}`),
    s.sampleFields.length
      ? pickL(c, "Say next, and we'll go through it box by box.", "తర్వాత అని చెప్పండి, ఒక్కో బాక్స్ చూద్దాం.", "आगे बोलिए, एक-एक खाना साथ में देखते हैं।", "Next అని చెప్పండి, ఒక్కో box చూద్దాం.", "Next बोलिए, एक-एक box साथ में देखते हैं।")
      : sayNext(c),
  ]);
}

function field(p: P, c: Ctx, simple: boolean) {
  const s = svc(p, c);
  const i = Number(p.i);
  const f = s?.sampleFields[i];
  if (!s || !f) return askStaff(c);
  const label = x(c, f.label);
  const value = f.value;
  if (simple) return join([dot(label), value && pickL(c, `For example: ${dot(value)}`, `ఉదాహరణ: ${dot(value)}`, `जैसे: ${dot(value)}`, `Example: ${dot(value)}`, `Example: ${dot(value)}`), sayNext(c)]);
  const n = s.sampleFields.length;
  return join([
    pickL(c, `Field ${i + 1} of ${n}: ${dot(label)}`, `మొత్తం ${n} లో బాక్స్ ${i + 1}: ${dot(label)}`, `${n} में से खाना ${i + 1}: ${dot(label)}`, `Field ${i + 1}, మొత్తం ${n}: ${dot(label)}`, `Field ${i + 1}, total ${n}: ${dot(label)}`),
    dot(x(c, f.help)),
    value && pickL(c, `The sample shows ${value}. That's made up, so write your own.`, `నమూనాలో ${value} ఉంది. అది ఊహాజనితం, మీ వివరాలు రాయండి.`, `नमूने में ${value} लिखा है। वह काल्पनिक है, आप अपनी जानकारी लिखिए।`, `Sample లో ${value} ఉంది. అది నిజం కాదు, మీ details రాయండి.`, `Sample में ${value} लिखा है। वो असली नहीं है, आप अपनी details लिखिए।`),
    // The instruction is given at the start and the end, not after every box.
    i === 0 && n > 1 && pickL(c, "Say next when you've written it.", "రాసిన తర్వాత, తర్వాత అని చెప్పండి.", "लिख लें तो आगे बोलिए।", "రాశాక next అని చెప్పండి.", "लिख लें तो next बोलिए।"),
    i === n - 1 && pickL(c, "That's the last box. Say next to find your counter.", "ఇదే చివరి బాక్స్. కౌంటర్ కోసం తర్వాత అని చెప్పండి.", "यह आख़िरी खाना है। काउंटर जानने के लिए आगे बोलिए।", "ఇదే last box. మీ counter కోసం next అని చెప్పండి.", "ये last box है। Counter जानने के लिए next बोलिए।"),
  ]);
}

function location(p: P, c: Ctx, simple: boolean) {
  const s = svc(p, c);
  if (!s) return askStaff(c);
  const places = locationsFor(c.config, s.id);
  const name = x(c, s.name);
  if (!places.length) {
    return pickL(c, `I don't have a counter listed for ${name}. ${askStaff(c)}`, `${name} కోసం కౌంటర్ వివరాలు నా దగ్గర లేవు. ${askStaff(c)}`, `${before(c, s.name)} के लिए कोई काउंटर मेरे पास नहीं है। ${askStaff(c)}`, `${name} కి counter details నా దగ్గర లేవు. ${askStaff(c)}`, `${name} के लिए कोई counter मेरे पास नहीं है। ${askStaff(c)}`);
  }
  const rest = places.slice(1).map((l) => x(c, l.name)).join(", ");
  return join([
    pickL(c, `For ${name}:`, `${name} కోసం:`, `${before(c, s.name)} के लिए:`),
    placeText(c, places[0].id, simple),
    rest && pickL(c, `You can also do this at ${rest}.`, `ఇది ${rest} దగ్గర కూడా చేస్తారు.`, `यह काम ${rest} पर भी होता है।`, `ఇది ${rest} దగ్గర కూడా చేయవచ్చు.`, `ये काम ${rest} पर भी हो जाता है।`),
  ]);
}

function faqText(p: P, c: Ctx) {
  const s = svc(p, c);
  const f = s?.faqs.find((q) => q.id === p.q);
  return f ? join([dot(x(c, f.a)), !s!.reviewed && unverified(p, c)]) : askStaff(c);
}

export function renderRef(ref: Ref, c: Ctx, simple = false): string {
  const e = ((simple || ref.s) && M[`${ref.k}.s`]) || M[ref.k];
  if (!e) return "";
  const m = (c.mixed && (c.lang === "te" ? e.teMix : c.lang === "hi" ? e.hiMix : undefined)) || e[c.lang];
  return typeof m === "function" ? m(ref.p ?? {}, c) : m;
}

export const renderAll = (refs: Ref[], c: Ctx, simple = false) =>
  refs.map((r) => renderRef(r, c, simple)).filter(Boolean).join(" ");

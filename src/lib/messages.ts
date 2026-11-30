import type { Lang, Ref, Snapshot } from "./types";
import { tc, tcBefore } from "./content-i18n";
import { findService, locationsFor, staffPoint, stepsFor } from "./engine";

/**
 * Every assistant utterance is a localized message rendered at display time, filled from the
 * scanner's configuration. Keys ending in ".s" are shorter versions for "simpler".
 * Nothing here states a bank rule: missing information is reported as missing.
 */
export interface Ctx { lang: Lang; config: Snapshot }
type P = Record<string, string | number>;
type Msg = (p: P, c: Ctx) => string;
type Entry = Record<Lang, string | Msg>;

const pickL = <T,>(c: Ctx, en: T, te: T, hi: T): T => ({ en, te, hi })[c.lang];
/** Configured text, translated when it is unchanged built-in content. */
const x = (c: Ctx, text: string) => tc(text, c.lang);
const dot = (s: string) => { const t = s.trim(); return !t ? "" : /[.!?।]$/.test(t) ? t : `${t}.`; };
const join = (parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");
const list = (c: Ctx, items: string[]) => items.map((i) => x(c, i).replace(/[.।]$/, "")).join("; ");
const svc = (p: P, c: Ctx) => findService(c.config, String(p.id));
const svcName = (p: P, c: Ctx) => x(c, svc(p, c)?.name ?? "");
/** A service name in front of a Hindi postposition. */
const before = (c: Ctx, name: string) => tcBefore(name, c.lang);
const svcBefore = (p: P, c: Ctx) => before(c, svc(p, c)?.name ?? "");

const askStaff = (c: Ctx) => {
  const desk = staffPoint(c.config);
  return desk
    ? pickL(c, `Please ask the staff at ${x(c, desk.name)}.`, `దయచేసి ${x(c, desk.name)} వద్ద సిబ్బందిని అడగండి.`, `कृपया ${x(c, desk.name)} पर स्टाफ़ से पूछिए।`)
    : pickL(c, "Please ask the branch staff.", "దయచేసి శాఖ సిబ్బందిని అడగండి.", "कृपया शाखा के स्टाफ़ से पूछिए।");
};
const unverified = (p: P, c: Ctx) =>
  svc(p, c)?.reviewed
    ? pickL(c, "Staff will confirm what applies to you.", "మీకు ఏది వర్తిస్తుందో సిబ్బంది నిర్ధారిస్తారు.", "आपके लिए क्या लागू है, स्टाफ़ पक्का करेगा।")
    : pickL(c, "This is example information that has not been verified by the bank. Please confirm with staff.", "ఇది బ్యాంక్ ధృవీకరించని ఉదాహరణ సమాచారం. సిబ్బందితో నిర్ధారించుకోండి.", "यह उदाहरण जानकारी है जिसे बैंक ने सत्यापित नहीं किया है। स्टाफ़ से पक्का कर लीजिए।");
const sayNext = (c: Ctx) => pickL(c, "Say next to continue.", "కొనసాగడానికి తర్వాత అని చెప్పండి.", "आगे बढ़ने के लिए आगे बोलिए।");

/** "Go to Counter 2. <how to find it> …" for one configured section. */
function placeText(c: Ctx, id: string, simple = false): string {
  const l = c.config.locations.find((v) => v.id === id);
  if (!l) return askStaff(c);
  const name = x(c, l.name);
  const head = pickL(c, `Go to ${name}.`, `${name} కి వెళ్ళండి.`, `${name} पर जाइए।`);
  const photo = l.photo
    ? pickL(c, "Its photo is on your screen.", "దాని ఫోటో మీ స్క్రీన్‌పై ఉంది.", "उसकी फ़ोटो आपकी स्क्रीन पर है।")
    : pickL(c, "No photo has been added for it.", "దానికి ఫోటో జోడించలేదు.", "उसकी फ़ोटो नहीं जोड़ी गई है।");
  if (simple) return join([head, photo]);
  const find = l.howToFind.trim()
    ? dot(x(c, l.howToFind))
    : pickL(c, "Directions to it are not configured, so ask any staff member if you can't see it.", "దారి వివరాలు నమోదు చేయలేదు; కనిపించకపోతే సిబ్బందిని అడగండి.", "रास्ते की जानकारी दर्ज नहीं है; न दिखे तो किसी स्टाफ़ से पूछिए।");
  return join([head, find, photo, dot(x(c, l.instructions))]);
}

export const M: Record<string, Entry> = {
  welcome: {
    en: (_p, c) => `Welcome to ${c.config.bank.name}, ${c.config.branch.name}. Which language would you like to use? English, Telugu or Hindi?`,
    te: (_p, c) => `Welcome to ${c.config.bank.name}, ${c.config.branch.name}. Which language would you like to use? English, Telugu or Hindi?`,
    hi: (_p, c) => `Welcome to ${c.config.bank.name}, ${c.config.branch.name}. Which language would you like to use? English, Telugu or Hindi?`,
  },
  "welcome.s": {
    en: "Please say English, Telugu or Hindi. Or tap a button.",
    te: "Please say English, Telugu or Hindi. Or tap a button.",
    hi: "Please say English, Telugu or Hindi. Or tap a button.",
  },
  lang_unclear: {
    en: "Sorry, I didn't catch the language. Please say English, Telugu or Hindi, or tap a button.",
    te: "Sorry, I didn't catch the language. Please say English, Telugu or Hindi, or tap a button.",
    hi: "Sorry, I didn't catch the language. Please say English, Telugu or Hindi, or tap a button.",
  },
  lang_set: { en: "Okay, we'll continue in English.", te: "సరే, ఇక తెలుగులో మాట్లాడుకుందాం.", hi: "ठीक है, अब हम हिंदी में बात करेंगे।" },
  lang_pick: {
    en: "Which language would you like? Say English, Telugu or Hindi.",
    te: "మీకు ఏ భాష కావాలి? English, తెలుగు లేదా हिन्दी అని చెప్పండి.",
    hi: "आप कौन-सी भाषा चाहेंगे? English, తెలుగు या हिन्दी बोलिए।",
  },

  /* ---------- branch ID ---------- */
  ask_branch: {
    en: "Please tell me this branch's ID. It is printed on the BranchVoice poster next to the QR code.",
    te: "దయచేసి ఈ శాఖ బ్రాంచ్ ఐడీ చెప్పండి. అది QR కోడ్ పక్కన ఉన్న పోస్టర్‌పై ఉంటుంది.",
    hi: "कृपया इस शाखा की ब्रांच आईडी बताइए। यह QR कोड के पास पोस्टर पर लिखी है।",
  },
  "ask_branch.s": {
    en: "Say the branch ID slowly, one letter or number at a time.",
    te: "బ్రాంచ్ ఐడీని ఒక్కో అక్షరం, ఒక్కో అంకె నెమ్మదిగా చెప్పండి.",
    hi: "ब्रांच आईडी एक-एक अक्षर और अंक धीरे-धीरे बोलिए।",
  },
  id_where: {
    en: (_p, c) => `The branch ID is printed on the BranchVoice poster near the QR code. ${askStaff(c)}`,
    te: (_p, c) => `బ్రాంచ్ ఐడీ QR కోడ్ దగ్గర ఉన్న పోస్టర్‌పై ఉంటుంది. ${askStaff(c)}`,
    hi: (_p, c) => `ब्रांच आईडी QR कोड के पास पोस्टर पर छपी है। ${askStaff(c)}`,
  },
  confirm_id: {
    en: (p) => `I heard ${p.spoken}. Is that correct? Please say yes or no.`,
    te: (p) => `నేను విన్నది: ${p.spoken}. ఇది సరైనదేనా? అవును లేదా కాదు అని చెప్పండి.`,
    hi: (p) => `मैंने सुना: ${p.spoken}. क्या यह सही है? हाँ या नहीं बोलिए।`,
  },
  confirm_unclear: {
    en: (p) => `Please say yes if ${p.spoken} is correct, or no to say it again.`,
    te: (p) => `${p.spoken} సరైనదైతే అవును అని, మళ్ళీ చెప్పాలంటే కాదు అని చెప్పండి.`,
    hi: (p) => `अगर ${p.spoken} सही है तो हाँ बोलिए, दोबारा बताना हो तो नहीं बोलिए।`,
  },
  id_unclear: {
    en: "Sorry, I couldn't hear the branch ID clearly. Please say it again slowly.",
    te: "క్షమించండి, బ్రాంచ్ ఐడీ స్పష్టంగా వినిపించలేదు. నెమ్మదిగా మళ్ళీ చెప్పండి.",
    hi: "माफ़ कीजिए, ब्रांच आईडी साफ़ सुनाई नहीं दी। धीरे-धीरे फिर से बोलिए।",
  },
  id_wrong: {
    en: (p) => `${p.spoken} does not match the ID for this branch. Please check the poster and say it again.`,
    te: (p) => `${p.spoken} ఈ శాఖ ఐడీతో సరిపోలడం లేదు. పోస్టర్ చూసి మళ్ళీ చెప్పండి.`,
    hi: (p) => `${p.spoken} इस शाखा की आईडी से मेल नहीं खाती। पोस्टर देखकर फिर से बोलिए।`,
  },
  id_many_tries: {
    en: (_p, c) => `You can also type the ID in the box below. ${askStaff(c)}`,
    te: (_p, c) => `కింద బాక్స్‌లో ఐడీ టైప్ కూడా చేయవచ్చు. ${askStaff(c)}`,
    hi: (_p, c) => `आप नीचे बॉक्स में आईडी टाइप भी कर सकते हैं। ${askStaff(c)}`,
  },
  id_retry: { en: "Okay, please say the branch ID once more, slowly.", te: "సరే, బ్రాంచ్ ఐడీని నెమ్మదిగా మరోసారి చెప్పండి.", hi: "ठीक है, ब्रांच आईडी एक बार फिर धीरे से बोलिए।" },
  branch_ok: {
    en: (_p, c) => `Thank you. You are at ${c.config.branch.name}.`,
    te: (_p, c) => `ధన్యవాదాలు. మీరు ${c.config.branch.name}లో ఉన్నారు.`,
    hi: (_p, c) => `धन्यवाद। आप ${c.config.branch.name} में हैं।`,
  },

  /* ---------- what do you need ---------- */
  ask_need: {
    en: (_p, c) => `What banking work do you need today? For example: ${examples(c)}.`,
    te: (_p, c) => `ఈరోజు మీకు ఏ బ్యాంకు పని కావాలి? ఉదాహరణకు: ${examples(c)}.`,
    hi: (_p, c) => `आज आपको बैंक का क्या काम है? जैसे: ${examples(c)}।`,
  },
  "ask_need.s": { en: "What do you need? You can tap one of the services.", te: "మీకు ఏం కావాలి? సేవల్లో ఒకదాన్ని నొక్కవచ్చు.", hi: "आपको क्या करना है? कोई सेवा भी दबा सकते हैं।" },
  need_unclear: {
    en: (_p, c) => `Sorry, I didn't understand. You can say, for example: ${examples(c)}. Or tap a service.`,
    te: (_p, c) => `క్షమించండి, అర్థం కాలేదు. ఉదాహరణకు ఇలా చెప్పవచ్చు: ${examples(c)}. లేదా సేవను నొక్కండి.`,
    hi: (_p, c) => `माफ़ कीजिए, समझ नहीं आया। जैसे बोल सकते हैं: ${examples(c)}। या कोई सेवा दबाइए।`,
  },
  which_service: { en: "Which banking work is this about? Say its name, or tap a service.", te: "ఇది ఏ బ్యాంకు పని గురించి? పేరు చెప్పండి లేదా సేవను నొక్కండి.", hi: "यह किस काम के बारे में है? उसका नाम बोलिए या सेवा दबाइए।" },
  choose: {
    en: (p, c) => `Which one do you mean: ${options(p, c, " or ")}?`,
    te: (p, c) => `మీకు ఏది కావాలి: ${options(p, c, " లేదా ")}?`,
    hi: (p, c) => `आप कौन-सा चाहते हैं: ${options(p, c, " या ")}?`,
  },
  switch_ask: {
    en: (p, c) => `Do you want to switch to ${svcName(p, c)}? Say yes or no.`,
    te: (p, c) => `${svcName(p, c)} కి మారాలా? అవును లేదా కాదు అని చెప్పండి.`,
    hi: (p, c) => `क्या ${svcBefore(p, c)} पर चलें? हाँ या नहीं बोलिए।`,
  },
  about: { en: (p, c) => `About ${svcName(p, c)}.`, te: (p, c) => `${svcName(p, c)} గురించి.`, hi: (p, c) => `${svcBefore(p, c)} के बारे में।` },

  /* ---------- service steps ---------- */
  overview: {
    en: (p, c) => overview(p, c),
    te: (p, c) => overview(p, c),
    hi: (p, c) => overview(p, c),
  },
  "overview.s": {
    en: (p, c) => `${svcName(p, c)}. ${sayNext(c)}`,
    te: (p, c) => `${svcName(p, c)}. ${sayNext(c)}`,
    hi: (p, c) => `${svcName(p, c)}। ${sayNext(c)}`,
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
    en: (p, c) => `That's all for ${svcName(p, c)}. Your summary is on screen. You can ask another question at any time.`,
    te: (p, c) => `${svcName(p, c)} వివరాలు పూర్తయ్యాయి. సారాంశం స్క్రీన్‌పై ఉంది. ఎప్పుడైనా ఇంకో ప్రశ్న అడగవచ్చు.`,
    hi: (p, c) => `${svcBefore(p, c)} की जानकारी पूरी हुई। सारांश स्क्रीन पर है। आप कभी भी दूसरा सवाल पूछ सकते हैं।`,
  },

  /* ---------- answers ---------- */
  place: { en: (p, c) => placeText(c, String(p.loc)), te: (p, c) => placeText(c, String(p.loc)), hi: (p, c) => placeText(c, String(p.loc)) },
  place_missing: {
    en: (p, c) => `${p.name} is not configured for this branch. ${askStaff(c)}`,
    te: (p, c) => `ఈ శాఖలో ${p.name} వివరాలు నమోదు చేయలేదు. ${askStaff(c)}`,
    hi: (p, c) => `इस शाखा में ${p.name} की जानकारी दर्ज नहीं है। ${askStaff(c)}`,
  },
  faq: { en: (p, c) => faqText(p, c), te: (p, c) => faqText(p, c), hi: (p, c) => faqText(p, c) },
  doc_info: {
    en: (p, c) => { const d = doc(p, c); return join([`This service lists: ${dot(x(c, d?.name ?? ""))}`, dot(x(c, d?.note ?? "")), `If you don't have it, I have no other information about what is accepted. ${askStaff(c)}`]); },
    te: (p, c) => { const d = doc(p, c); return join([`ఈ సేవకు అవసరమైనది: ${dot(x(c, d?.name ?? ""))}`, dot(x(c, d?.note ?? "")), `అది లేకపోతే, ఇంకేం అంగీకరిస్తారో నా దగ్గర సమాచారం లేదు. ${askStaff(c)}`]); },
    hi: (p, c) => { const d = doc(p, c); return join([`इस काम के लिए लिखा है: ${dot(x(c, d?.name ?? ""))}`, dot(x(c, d?.note ?? "")), `यह न हो तो और क्या चलेगा, इसकी जानकारी मेरे पास नहीं है। ${askStaff(c)}`]); },
  },
  hours: {
    en: (_p, c) => c.config.branch.hours ? `Working hours: ${dot(c.config.branch.hours)}` : `Working hours are not configured for this branch. ${askStaff(c)}`,
    te: (_p, c) => c.config.branch.hours ? `పని వేళలు: ${dot(c.config.branch.hours)}` : `ఈ శాఖ పని వేళలు నమోదు చేయలేదు. ${askStaff(c)}`,
    hi: (_p, c) => c.config.branch.hours ? `काम का समय: ${dot(c.config.branch.hours)}` : `इस शाखा का समय दर्ज नहीं है। ${askStaff(c)}`,
  },
  branchAddress: {
    en: (_p, c) => `This is ${c.config.branch.name}: ${addressOf(c)}.`,
    te: (_p, c) => `ఇది ${c.config.branch.name}: ${addressOf(c)}.`,
    hi: (_p, c) => `यह ${c.config.branch.name} है: ${addressOf(c)}।`,
  },
  contact: {
    en: (_p, c) => c.config.branch.contact ? `Branch contact: ${dot(c.config.branch.contact)}` : `Contact details are not configured for this branch. ${askStaff(c)}`,
    te: (_p, c) => c.config.branch.contact ? `శాఖ సంప్రదింపు: ${dot(c.config.branch.contact)}` : `ఈ శాఖ సంప్రదింపు వివరాలు నమోదు చేయలేదు. ${askStaff(c)}`,
    hi: (_p, c) => c.config.branch.contact ? `शाखा का संपर्क: ${dot(c.config.branch.contact)}` : `इस शाखा का संपर्क दर्ज नहीं है। ${askStaff(c)}`,
  },
  privacy: {
    en: "For your safety, I hid the private number or password. Never share your OTP, PIN or password with anyone.",
    te: "మీ భద్రత కోసం ప్రైవేట్ నంబర్ లేదా పాస్‌వర్డ్‌ను దాచాను. మీ OTP, PIN లేదా పాస్‌వర్డ్ ఎవరికీ చెప్పకండి.",
    hi: "आपकी सुरक्षा के लिए मैंने निजी नंबर या पासवर्ड छिपा दिया है। अपना OTP, PIN या पासवर्ड किसी को न बताएँ।",
  },
  safety: {
    en: "Important: never share your OTP, PIN or password with anyone, even someone who says they are from the bank.",
    te: "ముఖ్యం: మీ OTP, PIN లేదా పాస్‌వర్డ్ ఎవరికీ చెప్పకండి — బ్యాంక్ నుండి అని చెప్పినా సరే.",
    hi: "ज़रूरी: अपना OTP, PIN या पासवर्ड किसी को न बताएँ — चाहे कोई ख़ुद को बैंक वाला बताए।",
  },
  unavailable: {
    en: (p, c) => `${x(c, String(p.name))} is not configured in this branch's assistant. ${askStaff(c)}`,
    te: (p, c) => `${x(c, String(p.name))} ఈ శాఖ అసిస్టెంట్‌లో నమోదు చేయలేదు. ${askStaff(c)}`,
    hi: (p, c) => `${x(c, String(p.name))} इस शाखा के सहायक में दर्ज नहीं है। ${askStaff(c)}`,
  },
  no_step: {
    en: (p, c) => `That information is not configured for ${svcName(p, c)}. ${askStaff(c)}`,
    te: (p, c) => `${svcName(p, c)} కోసం ఆ సమాచారం నమోదు చేయలేదు. ${askStaff(c)}`,
    hi: (p, c) => `${svcBefore(p, c)} के लिए यह जानकारी दर्ज नहीं है। ${askStaff(c)}`,
  },
  unknown: {
    en: (_p, c) => `Sorry, that is not configured in this branch's assistant. ${askStaff(c)}`,
    te: (_p, c) => `క్షమించండి, ఆ సమాచారం ఈ శాఖ అసిస్టెంట్‌లో లేదు. ${askStaff(c)}`,
    hi: (_p, c) => `माफ़ कीजिए, यह जानकारी इस शाखा के सहायक में नहीं है। ${askStaff(c)}`,
  },

  /* ---------- global ---------- */
  human: {
    en: (_p, c) => { const d = staffPoint(c.config); return join(["Bank staff can help you in person.", d ? placeText(c, d.id) : "Please ask any staff member.", "Say continue when you want to come back."]); },
    te: (_p, c) => { const d = staffPoint(c.config); return join(["బ్యాంక్ సిబ్బంది నేరుగా సహాయం చేస్తారు.", d ? placeText(c, d.id) : "ఏ సిబ్బందినైనా అడగండి.", "తిరిగి రావాలంటే కొనసాగించు అని చెప్పండి."]); },
    hi: (_p, c) => { const d = staffPoint(c.config); return join(["बैंक स्टाफ़ आपकी सीधे मदद करेगा।", d ? placeText(c, d.id) : "किसी भी स्टाफ़ से पूछिए।", "वापस आना हो तो आगे बोलिए।"]); },
  },
  resume: { en: "Shall we continue where we left off?", te: "మనం ఆపిన చోటు నుండి కొనసాగిద్దామా?", hi: "क्या हम वहीं से आगे बढ़ें जहाँ रुके थे?" },
  back_to: { en: "Okay, back to where we were.", te: "సరే, మనం ఆపిన చోటుకి వెళ్దాం.", hi: "ठीक है, वहीं चलते हैं जहाँ हम थे।" },
  anything_else: { en: "Is there anything else I can help you with?", te: "ఇంకా ఏమైనా సహాయం కావాలా?", hi: "क्या मैं और किसी चीज़ में मदद करूँ?" },
  already: { en: "We're already working on that. Let's continue.", te: "మనం అదే చేస్తున్నాం. కొనసాగిద్దాం.", hi: "हम इसी पर काम कर रहे हैं। आगे बढ़ते हैं।" },
  not_sure: { en: "Sorry, I didn't catch that. Could you say it again in a few words?", te: "క్షమించండి, అర్థం కాలేదు. కొన్ని మాటల్లో మళ్ళీ చెప్పగలరా?", hi: "माफ़ कीजिए, समझ नहीं पाया। कुछ शब्दों में फिर से बोलेंगे?" },
  step_hint: { en: "Say next to continue, back to go back, or ask me a question.", te: "కొనసాగడానికి తర్వాత, వెనక్కి వెళ్ళడానికి వెనక్కి అని చెప్పండి, లేదా ప్రశ్న అడగండి.", hi: "आगे बढ़ने के लिए आगे, पीछे जाने के लिए पीछे बोलिए, या सवाल पूछिए।" },
  at_start: { en: "We're at the first step already.", te: "మనం ఇప్పటికే మొదటి దశలో ఉన్నాం.", hi: "आप पहले से ही पहले चरण पर हैं।" },
  restart_confirm: { en: "Do you want to start over? Your progress will be cleared. Please say yes or no.", te: "మళ్ళీ మొదటి నుండి మొదలుపెట్టాలా? అవును లేదా కాదు అని చెప్పండి.", hi: "क्या आप फिर से शुरू करना चाहते हैं? हाँ या नहीं बोलिए।" },
  restart_cancel: { en: "Okay, we'll carry on.", te: "సరే, కొనసాగిద్దాం.", hi: "ठीक है, आगे बढ़ते हैं।" },
  bye: { en: "Thank you for visiting. If you need anything else, tap the microphone or type below.", te: "వచ్చినందుకు ధన్యవాదాలు. ఇంకా ఏమైనా కావాలంటే మైక్ నొక్కండి లేదా టైప్ చేయండి.", hi: "आने के लिए धन्यवाद। और कुछ चाहिए तो माइक दबाइए या टाइप कीजिए।" },
  capabilities: {
    en: "I can explain the documents, show the sample form and how to fill it, and show which counter to go to. Say repeat, simpler, back, or talk to staff at any time.",
    te: "అవసరమైన పత్రాలు, నమూనా ఫారం, దాన్ని నింపే విధానం, ఏ కౌంటర్‌కి వెళ్ళాలో చెప్పగలను. ఎప్పుడైనా మళ్ళీ, సులభంగా, వెనక్కి, సిబ్బంది అని చెప్పవచ్చు.",
    hi: "मैं दस्तावेज़, नमूना फ़ॉर्म, उसे भरने का तरीका और सही काउंटर बता सकता हूँ। कभी भी दोबारा, आसान, पीछे या स्टाफ़ बोलिए।",
  },
};

function examples(c: Ctx) {
  return c.config.services.filter((s) => s.key !== "other").slice(0, 3).map((s) => x(c, s.name)).join(", ") || x(c, c.config.services[0]?.name ?? "");
}
const options = (p: P, c: Ctx, sep: string) => String(p.ids).split(",").map((id) => x(c, findService(c.config, id)?.name ?? "")).filter(Boolean).join(sep);
const addressOf = (c: Ctx) => { const b = c.config.branch; return [b.address, b.city, b.state, b.pin].filter(Boolean).join(", "); };
const doc = (p: P, c: Ctx) => svc(p, c)?.documents.find((d) => d.id === p.doc);

function overview(p: P, c: Ctx) {
  const s = svc(p, c);
  if (!s) return askStaff(c);
  const empty = !s.instructions.length && !s.details.trim() && !s.requirements.length;
  const next = stepsFor(s)[1];
  const ahead = {
    documents: pickL(c, "Next are the documents.", "తర్వాత పత్రాలు.", "आगे दस्तावेज़ हैं।"),
    form: pickL(c, "Next is the form.", "తర్వాత ఫారం.", "आगे फ़ॉर्म है।"),
    location: pickL(c, "Next is where to go.", "తర్వాత ఎక్కడికి వెళ్ళాలో.", "आगे बताऊँगा कहाँ जाना है।"),
  }[next as "documents" | "form" | "location"];
  const steps = s.instructions.map((i, n) => `${n + 1}. ${dot(x(c, i))}`).join(" ");
  return join([
    pickL(c, `You need help with ${x(c, s.name)}.`, `మీకు ${x(c, s.name)} కోసం సహాయం కావాలి.`, `आपको ${before(c, s.name)} में मदद चाहिए।`),
    empty && pickL(c, `The procedure is not configured for this branch. ${askStaff(c)}`, `ఈ శాఖకు విధానం నమోదు చేయలేదు. ${askStaff(c)}`, `इस शाखा के लिए तरीका दर्ज नहीं है। ${askStaff(c)}`),
    dot(x(c, s.details)),
    steps,
    s.requirements.length > 0 && pickL(c, `Also note: ${dot(list(c, s.requirements))}`, `ఇది కూడా గమనించండి: ${dot(list(c, s.requirements))}`, `यह भी ध्यान रखें: ${dot(list(c, s.requirements))}`),
    c.config.bank.notes && pickL(c, `Note from the bank: ${dot(c.config.bank.notes)}`, `బ్యాంక్ సూచన: ${dot(c.config.bank.notes)}`, `बैंक की सूचना: ${dot(c.config.bank.notes)}`),
    !empty && unverified(p, c),
    ahead,
    sayNext(c),
  ]);
}

function documents(p: P, c: Ctx, simple: boolean) {
  const s = svc(p, c);
  if (!s) return askStaff(c);
  if (s.mode === "info" || !s.documentsRequired) {
    return pickL(c, `No documents are listed for ${x(c, s.name)}. ${askStaff(c)}`, `${x(c, s.name)} కోసం పత్రాలేవీ నమోదు చేయలేదు. ${askStaff(c)}`, `${before(c, s.name)} के लिए कोई दस्तावेज़ दर्ज नहीं है। ${askStaff(c)}`);
  }
  if (!s.documents.length) {
    return pickL(c, `The document list for ${x(c, s.name)} is not configured. ${askStaff(c)}`, `${x(c, s.name)} పత్రాల జాబితా నమోదు చేయలేదు. ${askStaff(c)}`, `${before(c, s.name)} के दस्तावेज़ों की सूची दर्ज नहीं है। ${askStaff(c)}`);
  }
  const items = s.documents.map((d) => x(c, d.name) + (!simple && d.note ? ` — ${x(c, d.note)}` : "")).join("; ");
  return join([
    pickL(c, `For ${x(c, s.name)}, bring: ${dot(items)}`, `${x(c, s.name)} కోసం తీసుకురావలసినవి: ${dot(items)}`, `${before(c, s.name)} के लिए लाइए: ${dot(items)}`),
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
      ? pickL(c, `The form is called ${dot(name)}`, `ఫారం పేరు: ${dot(name)}`, `फ़ॉर्म का नाम है: ${dot(name)}`)
      : pickL(c, `The form name is not configured. ${askStaff(c)}`, `ఫారం పేరు నమోదు చేయలేదు. ${askStaff(c)}`, `फ़ॉर्म का नाम दर्ज नहीं है। ${askStaff(c)}`),
    s.blankForm && pickL(c, "A blank copy is on your screen.", "ఖాళీ ఫారం మీ స్క్రీన్‌పై ఉంది.", "खाली फ़ॉर्म आपकी स्क्रीन पर है।"),
    filled && pickL(c, "You can also see a filled sample. It uses made-up details, so write your own.", "నింపిన నమూనా కూడా చూడవచ్చు. అందులో ఊహాజనిత వివరాలు ఉన్నాయి; మీ వివరాలే రాయండి.", "भरा हुआ नमूना भी देख सकते हैं। उसमें काल्पनिक जानकारी है, आप अपनी लिखिए।"),
    !s.blankForm && !filled && pickL(c, `No sample of this form has been added. ${askStaff(c)}`, `ఈ ఫారం నమూనా జోడించలేదు. ${askStaff(c)}`, `इस फ़ॉर्म का नमूना नहीं जोड़ा गया है। ${askStaff(c)}`),
    sayNext(c),
  ]);
}

function field(p: P, c: Ctx, simple: boolean) {
  const s = svc(p, c);
  const i = Number(p.i);
  const f = s?.sampleFields[i];
  if (!s || !f) return askStaff(c);
  const label = x(c, f.label);
  const value = f.value;
  if (simple) return pickL(c, `${label}. Sample: ${value}. Say next.`, `${label}. నమూనా: ${value}. తర్వాత అని చెప్పండి.`, `${label}। नमूना: ${value}। आगे बोलिए।`);
  const n = s.sampleFields.length;
  return join([
    pickL(c, `Field ${i + 1} of ${n}: ${dot(label)}`, `బాక్స్ ${i + 1} / ${n}: ${dot(label)}`, `खाना ${i + 1} / ${n}: ${dot(label)}`),
    dot(x(c, f.help)),
    value && pickL(c, `The sample shows ${value}. That is made up — write your own details.`, `నమూనాలో ${value} ఉంది. ఇది ఊహాజనితం — మీ వివరాలు రాయండి.`, `नमूने में ${value} लिखा है। यह काल्पनिक है — अपनी जानकारी लिखिए।`),
    sayNext(c),
  ]);
}

function location(p: P, c: Ctx, simple: boolean) {
  const s = svc(p, c);
  if (!s) return askStaff(c);
  const places = locationsFor(c.config, s.id);
  const name = x(c, s.name);
  if (!places.length) {
    return pickL(c, `No counter has been configured for ${name}. ${askStaff(c)}`, `${name} కోసం కౌంటర్ నమోదు చేయలేదు. ${askStaff(c)}`, `${before(c, s.name)} के लिए कोई काउंटर दर्ज नहीं है। ${askStaff(c)}`);
  }
  const rest = places.slice(1).map((l) => x(c, l.name)).join(", ");
  return join([
    pickL(c, `For ${name}:`, `${name} కోసం:`, `${before(c, s.name)} के लिए:`),
    placeText(c, places[0].id, simple),
    rest && pickL(c, `This is also handled at ${rest}.`, `ఇది ${rest} వద్ద కూడా చేస్తారు.`, `यह काम ${rest} पर भी होता है।`),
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
  const m = e[c.lang];
  return typeof m === "function" ? m(ref.p ?? {}, c) : m;
}

export const renderAll = (refs: Ref[], c: Ctx, simple = false) =>
  refs.map((r) => renderRef(r, c, simple)).filter(Boolean).join(" ");

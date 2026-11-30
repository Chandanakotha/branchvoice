import type { Detour, EngineInput, EngineResult, Lang, Ref, Service, SessionState, Snapshot, StepKind } from "./types";
import {
  asksAutomatic, asksWhere, codeMatches, isUnsure, detectInfo, detectLanguage, detectTopic, globalCommand, has, isGenericWhere, isGreeting, isMissing,
  isNext, isNo, isThanks, isYes, matchDocument, matchFaq, matchFunction, matchLocation, matchServices, normalize, spellId,
  spokenCode, wordCount, type Topic,
} from "./nlu";
import { tc } from "./content-i18n";
import { applyStyle, detectStyle, listenLang, nextListenLang } from "./language";
import { redact } from "./redact";

/**
 * BranchVoice conversation engine — a deterministic state machine driven entirely by one
 * scanner's saved configuration. It never invents bank rules: anything not configured is
 * answered with "ask branch staff". In AI mode the LLM is only consulted for free-form
 * questions the engine flags as `unknown`.
 */

/** There is no language step: the visitor just speaks, and the language is worked out from that. */
export const initialState = (config?: Pick<Snapshot, "requireBranchId">): SessionState => ({
  lang: null, mixed: false, langLocked: false, listen: null, misses: 0,
  stage: config?.requireBranchId ? "branchId" : "need", candidate: null, idAttempts: 0, serviceId: null, step: "overview",
  fieldIndex: 0, docsChecked: [], detour: null, pendingRestart: false, lastSay: [{ k: "welcome" }],
});

export const findService = (config: Snapshot, id: string | null) => config.services.find((s) => s.id === id) ?? null;
export const locationsFor = (config: Snapshot, serviceId: string) => config.locations.filter((l) => l.serviceIds.includes(serviceId));
export const staffPoint = (config: Snapshot) => config.locations.find((l) => l.type === "enquiry" || l.type === "helpdesk") ?? null;

/** The steps this particular service needs, based on how it was configured. */
export function stepsFor(s: Service): StepKind[] {
  const out: StepKind[] = ["overview"];
  if (s.mode !== "info" && s.documentsRequired) out.push("documents");
  if (s.mode === "form") {
    out.push("form");
    if (s.sampleFields.length) out.push("fields");
  }
  out.push("location", "complete");
  return out;
}

/** Drop references to things that were edited away since the visitor's last page load. */
export function reconcile(config: Snapshot, saved: SessionState): SessionState {
  // Visits saved by an earlier version lack the newer fields, and may be at the removed language step.
  if ((saved.stage as string) === "language") return initialState(config);
  const s = { ...initialState(config), ...saved };
  if (s.stage !== "service") return { ...s, detour: null };
  const service = findService(config, s.serviceId);
  if (!service) return { ...s, stage: "need", serviceId: null, step: "overview", fieldIndex: 0, docsChecked: [], detour: null };
  const step = stepsFor(service).includes(s.step) ? s.step : "overview";
  return { ...s, step, fieldIndex: Math.min(s.fieldIndex, Math.max(0, service.sampleFields.length - 1)), detour: null };
}

/** The prompt for wherever the visitor currently is — used for repeat, simplify, language change and resume. */
export function stepPrompt(config: Snapshot, s: SessionState, simple = false): Ref[] {
  const r = (k: string, p?: Ref["p"]): Ref => ({ k, p, s: simple || undefined });
  switch (s.stage) {
    case "branchId": return [r("ask_branch")];
    case "branchConfirm": return [r("confirm_id", { spoken: spellId(s.candidate ?? "") })];
    case "need": return [r("ask_need")];
    case "service": {
      const id = s.serviceId!;
      return [s.step === "fields" ? r("field", { id, i: s.fieldIndex }) : r(s.step, { id })];
    }
  }
}

const topicStep = (service: Service, topic: Topic | null): StepKind | null => {
  if (!topic) return null;
  const steps = stepsFor(service);
  if (topic === "fields") return steps.includes("fields") ? "fields" : steps.includes("form") ? "form" : null;
  return steps.includes(topic) ? topic : null;
};

/** Removes secrets from the visitor's words before anything else looks at them. */
export function cleanInput(stage: SessionState["stage"], input: EngineInput): { input: EngineInput; redacted: boolean } {
  const opts = { expectingId: stage === "branchId" || stage === "branchConfirm" };
  const main = input.text === undefined ? null : redact(input.text, opts);
  const alts = input.alternatives?.map((a) => redact(a, opts));
  return {
    input: { ...input, text: main?.text, alternatives: alts?.map((a) => a.text) },
    redacted: !!main?.redacted || !!alts?.some((a) => a.redacted),
  };
}

export function step(config: Snapshot, prev: SessionState, raw: EngineInput): EngineResult {
  const { input, redacted } = cleanInput(prev.stage, raw);
  const result = converse(config, prev, input);
  if (!redacted) return result;
  const say: Ref[] = [{ k: "privacy" }, ...result.say.filter((r) => r.k !== "safety" && r.k !== "privacy")];
  return { ...result, say, redacted: true, state: { ...result.state, lastSay: say }, effects: result.effects?.filter((e) => e !== "silent") };
}

/** Below this the recogniser's own guess is too unreliable to act on. */
const UNSURE = 0.4;

/** Works out the language of what was said, then answers it, or asks for it to be said again. */
function converse(config: Snapshot, prev: SessionState, input: EngineInput): EngineResult {
  const text = (input.text ?? "").trim();
  if (!text || input.action) return respond(config, prev, input);
  const voice = input.via === "voice";
  const heardAs = input.heardAs ?? listenLang(prev);
  // "Repeat" should still repeat the last real answer, so lastSay is left alone.
  const sayAgain = (s: SessionState): EngineResult => ({
    state: { ...s, misses: s.misses + 1, listen: voice && !s.langLocked ? nextListenLang(heardAs) : null },
    say: [{ k: "say_again" }],
  });
  const detected = detectStyle(text);
  const unsure = voice && !!input.confidence && input.confidence < UNSURE && prev.stage !== "branchConfirm" && globalCommand(text) !== "stop";
  if (unsure || (voice && detected.conflict)) return sayAgain(prev);

  // Spelled-out letters of a Branch ID say nothing about the visitor's language.
  const isId = (prev.stage === "branchId" || prev.stage === "branchConfirm") && spokenCode(text).length >= 3 && (detected.byScript || detected.strength !== "strong");
  const heard = isId ? prev : { ...prev, ...applyStyle(prev, detected) };
  const result = respond(config, heard, input);
  const clear = detected.strength === "strong";
  // Words written by another language's recogniser are often wrong. If they make no sense, say so and
  // listen again in the language they point to, instead of answering a question nobody asked.
  if (result.unknown && voice && detected.lang && detected.lang !== heardAs && !heard.langLocked) {
    return { state: { ...heard, misses: heard.misses + 1, listen: null }, say: [{ k: "say_again" }] };
  }
  // Nothing recognisable was understood: ask again rather than guess (or pass noise to the AI service).
  if (result.unknown && !clear && (voice || !heard.lang)) return sayAgain(heard);
  const misses = result.unknown ? heard.misses + 1 : 0;
  // Repeated misses suggest the wrong recogniser, unless the words themselves confirm it is the right one.
  const rightEar = clear && !detected.byScript && detected.lang === heardAs;
  const listen = voice && result.unknown && misses >= 2 && !rightEar && !heard.langLocked ? nextListenLang(heardAs) : null;
  return { ...result, state: { ...result.state, misses, listen } };
}

function respond(config: Snapshot, prev: SessionState, input: EngineInput): EngineResult {
  const s: SessionState = { ...prev, docsChecked: [...prev.docsChecked], lastSay: [...prev.lastSay] };
  const text = (input.text ?? "").trim();
  const alts = [text, ...(input.alternatives ?? [])].filter(Boolean);
  let action = input.action ?? null;

  const say = (refs: Ref[], extra: Partial<EngineResult> = {}): EngineResult => {
    if (refs.length) s.lastSay = refs;
    return { state: s, say: refs, ...extra };
  };
  const silent = (): EngineResult => ({ state: s, say: [], effects: ["silent"] });
  const restart = (): EngineResult => ({ state: initialState(config), say: [{ k: "welcome" }], effects: ["restart"] });
  const prompt = (simple = false) => stepPrompt(config, s, simple);

  /* ----- restart confirmation ----- */
  if (s.pendingRestart) {
    const a = action ?? (isNo(text) ? "no" : isYes(text) ? "yes" : null);
    if (a === "yes" || a === "restart:confirm") return restart();
    if (a === "no" || a === "restart:cancel") {
      s.pendingRestart = false;
      return say([{ k: "restart_cancel" }, ...prompt()]);
    }
    return say([{ k: "restart_confirm" }]);
  }

  /* ----- commands that work everywhere ----- */
  if (!action && text) {
    const command = globalCommand(text);
    // "update my passbook again" is a request, not "repeat"; "where is the manager room" is a place.
    const isRequest = (command === "repeat" || command === "stop" || command === "back") && matchServices(config, text).ids.length > 0;
    const isPlace = command === "human" && detectTopic(text) === "location" && !!matchLocation(config, text);
    if (!isRequest && !isPlace) action = command;
  }

  switch (action) {
    case "stop": return { state: s, say: [], effects: ["stopSpeech", "silent"] };
    case "repeat": return { state: s, say: s.lastSay };
    case "simplify": return say(prompt(true), { effects: ["slow"] });
    case "restart":
      s.pendingRestart = true;
      return say([{ k: "restart_confirm" }]);
    case "restart:confirm": return restart();
    case "human":
      s.detour = { kind: "human" };
      return say([{ k: "human" }]);
    case "langPicker":
      s.detour = { kind: "language" };
      return say([{ k: "lang_pick" }]);
    case "capabilities":
      return say([{ k: "capabilities" }, ...(s.stage === "service" ? prompt(true) : [])]);
    case "back": return goBack();
  }
  if (action === "lang:auto") return autoLanguage();
  // A button, or a request such as "Hindi mein bolo", fixes the language. A language name on its own only switches.
  if (action?.startsWith("lang:")) return setLanguage(action.slice(5) as Lang, !!input.action || wordCount(text) > 1);

  /* ----- returning from a side trip ----- */
  const detour: Detour = s.detour;
  if (detour) {
    if (detour.kind === "language") {
      const l = detectLanguage(text);
      if (l) return setLanguage(l, wordCount(text) > 1);
      if (asksAutomatic(text)) return autoLanguage();
      // Anything else is a request: choosing a language is never compulsory.
      if (!text && !action) return say([{ k: "lang_pick" }]);
    }
    const yes = action === "yes" || (!action && !isNo(text) && wordCount(text) <= 4 && (isYes(text) || isNext(text)));
    const no = action === "no" || (!action && wordCount(text) <= 4 && isNo(text));
    if (detour.kind === "switch") {
      if (yes) return startService(detour.serviceId, detour.step);
      if (no) return resume();
    } else if (detour.kind === "choose") {
      const picked = pick(detour.serviceIds);
      if (picked) return startService(picked, detour.step);
      if (no) return resume();
    } else if (yes || action === "next" || (no && s.stage === "need")) return resume();
    if (action === "resume") return resume();
    s.detour = null; // anything else is a new request
  }
  if (action === "resume") return say(prompt());

  /* ----- stage handlers ----- */
  switch (s.stage) {
    case "branchId": {
      if (action?.startsWith("id:")) return proposeId(action.slice(3));
      if (text && has(text, ["don t know", "do not know", "not sure", "where is it", "where do i find", "pata nahi", "maloom nahi", "teliyadu", "पता नहीं", "मालूम नहीं", "తెలియదు", "ఎక్కడ ఉంది"])) {
        return say([{ k: "id_where" }]);
      }
      const actual = config.branch.code;
      const plain = (t: string) => normalize(t).replace(/ /g, "").toUpperCase();
      if (alts.some((t) => codeMatches(spokenCode(t), actual) || plain(t).includes(plain(actual)))) return proposeId(actual);
      const heard = spokenCode(text);
      if (heard.length >= 3) return proposeId(heard);
      s.idAttempts += 1;
      return say([{ k: "id_unclear" }, ...(s.idAttempts >= 3 ? [{ k: "id_many_tries" }] : [])]);
    }
    case "branchConfirm": {
      const spoken = { spoken: spellId(s.candidate ?? "") };
      if (input.via === "voice" && !!input.confidence && input.confidence < 0.4 && !action) return say([{ k: "confirm_unclear", p: spoken }]);
      const no = action === "no" || (!action && isNo(text));
      const yes = action === "yes" || (!action && !no && isYes(text));
      if (yes) {
        if (codeMatches(s.candidate ?? "", config.branch.code)) {
          s.stage = "need";
          s.candidate = null;
          return say([{ k: "branch_ok" }, { k: "ask_need" }]);
        }
        s.idAttempts += 1;
        s.stage = "branchId";
        s.candidate = null;
        return say([{ k: "id_wrong", p: spoken }, ...(s.idAttempts >= 2 ? [{ k: "id_many_tries" }] : [])]);
      }
      if (no) {
        s.stage = "branchId";
        s.candidate = null;
        return say([{ k: "id_retry" }]);
      }
      if (action?.startsWith("id:")) return proposeId(action.slice(3));
      const heard = spokenCode(text);
      if (heard.length >= 3) return proposeId(codeMatches(heard, config.branch.code) ? config.branch.code : heard);
      return say([{ k: "confirm_unclear", p: spoken }]);
    }
    case "need":
    case "service":
      return handleRequest();
  }

  /* ================= helpers (closures over s) ================= */

  function setLanguage(l: Lang, lock: boolean): EngineResult {
    if (l !== s.lang) s.mixed = false;
    s.lang = l;
    s.langLocked = lock;
    s.listen = null;
    s.detour = null;
    return say([{ k: "lang_set" }, ...prompt()]);
  }

  function autoLanguage(): EngineResult {
    s.langLocked = false;
    s.listen = null;
    s.detour = null;
    return say([{ k: "lang_auto" }, ...prompt()]);
  }

  function resume(): EngineResult {
    s.detour = null;
    return say([{ k: "back_to" }, ...prompt()]);
  }

  function proposeId(id: string): EngineResult {
    s.candidate = id.toUpperCase();
    s.stage = "branchConfirm";
    return say([{ k: "confirm_id", p: { spoken: spellId(s.candidate) } }]);
  }

  /** Which of the offered services did the visitor mean? */
  function pick(ids: string[]): string | null {
    if (action?.startsWith("service:")) return action.slice(8);
    if (!text) return null;
    if (has(text, ["first", "first one", "pehla", "modati", "पहला", "మొదటి"])) return ids[0];
    if (has(text, ["second", "second one", "dusra", "rendava", "दूसरा", "రెండవ"])) return ids[1] ?? null;
    const hits = matchServices(config, text).ids.filter((i) => ids.includes(i));
    if (hits.length === 1) return hits[0];
    const said = normalize(text).trim().split(" ");
    const scored = ids.map((id) => {
      const svc = findService(config, id)!;
      const others = ids.filter((o) => o !== id).flatMap((o) => normalize(`${findService(config, o)!.name} ${tc(findService(config, o)!.name, s.lang ?? "en")}`).trim().split(" "));
      const own = normalize(`${svc.name} ${tc(svc.name, s.lang ?? "en")}`).trim().split(" ").filter((w) => !others.includes(w));
      return { id, n: own.filter((w) => said.includes(w)).length };
    }).filter((x) => x.n > 0);
    return scored.length === 1 ? scored[0].id : null;
  }

  function startService(id: string, at: StepKind = "overview"): EngineResult {
    const service = findService(config, id);
    if (!service) return say([{ k: "ask_need" }]);
    if (s.serviceId !== id) { s.docsChecked = []; s.fieldIndex = 0; }
    s.stage = "service";
    s.serviceId = id;
    s.detour = null;
    s.step = stepsFor(service).includes(at) ? at : "overview";
    if (s.step === "overview") s.fieldIndex = 0;
    return say([...(s.step === "overview" || s.step === "location" ? [] : [{ k: "about", p: { id } }]), ...prompt()]);
  }

  function goTo(at: StepKind): EngineResult {
    s.step = at;
    s.detour = null;
    if (at === "fields") s.fieldIndex = Math.min(s.fieldIndex, Math.max(0, findService(config, s.serviceId)!.sampleFields.length - 1));
    return say(prompt());
  }

  function advance(): EngineResult {
    const service = findService(config, s.serviceId)!;
    if (s.step === "fields" && s.fieldIndex < service.sampleFields.length - 1) {
      s.fieldIndex += 1;
      return say(prompt());
    }
    const steps = stepsFor(service);
    const next = steps[steps.indexOf(s.step) + 1];
    if (!next) return say([{ k: "anything_else" }]);
    if (next === "fields") s.fieldIndex = 0;
    s.step = next;
    return say(prompt());
  }

  function goBack(): EngineResult {
    if (s.detour) return resume();
    switch (s.stage) {
      case "branchId": return say([{ k: "at_start" }, ...prompt()]);
      case "branchConfirm": s.stage = "branchId"; s.candidate = null; return say(prompt());
      case "need":
        if (!config.requireBranchId) return say([{ k: "at_start" }, ...prompt()]);
        s.stage = "branchId";
        return say(prompt());
      case "service": {
        const service = findService(config, s.serviceId)!;
        if (s.step === "fields" && s.fieldIndex > 0) { s.fieldIndex -= 1; return say(prompt()); }
        const steps = stepsFor(service);
        const before = steps[steps.indexOf(s.step) - 1];
        if (!before) { s.stage = "need"; s.serviceId = null; return say(prompt()); }
        if (before === "fields") s.fieldIndex = Math.max(0, service.sampleFields.length - 1);
        s.step = before;
        return say(prompt());
      }
    }
  }

  /** Answer a question without losing the visitor's place. */
  function answer(refs: Ref[], locationId: string | null = null, extra: Partial<EngineResult> = {}): EngineResult {
    if (locationId || s.stage === "service") s.detour = { kind: "answer", locationId };
    return say([...refs, { k: s.stage === "service" ? "resume" : "anything_else" }], extra);
  }

  function handleRequest(): EngineResult {
    const inService = s.stage === "service";
    const current = inService ? findService(config, s.serviceId) : null;

    /* buttons */
    if (action) {
      if (action.startsWith("service:")) return startService(action.slice(8));
      if (action.startsWith("location:")) {
        const id = action.slice(9);
        return answer([{ k: "place", p: { loc: id } }], id);
      }
      if (action === "another") { s.stage = "need"; s.serviceId = null; s.detour = null; return say(prompt()); }
      if (current) {
        if (action === "next" || action === "yes") return advance();
        if (action === "no") return say([{ k: "step_hint" }]);
        if (action.startsWith("goto:")) {
          const at = action.slice(5) as StepKind;
          return stepsFor(current).includes(at) ? goTo(at) : say(prompt());
        }
        if (action.startsWith("field:")) {
          s.fieldIndex = Math.max(0, Math.min(current.sampleFields.length - 1, Number(action.slice(6)) || 0));
          return goTo("fields");
        }
        if (action.startsWith("doc:")) {
          const id = action.slice(4);
          s.docsChecked = s.docsChecked.includes(id) ? s.docsChecked.filter((d) => d !== id) : [...s.docsChecked, id];
          return silent();
        }
      }
      return say(prompt());
    }
    if (!text) return say(prompt());

    const topic = detectTopic(text);
    const match = matchServices(config, text);
    const short = wordCount(text) <= 4 && !match.ids.length && !topic;

    /* "I don't know which service I need": the Help Desk asks, in the visitor's own words */
    if (!match.ids.length && isUnsure(text)) return say([{ k: "help_desk" }]);

    /* plain "yes / next / no" */
    if (short && !isNo(text) && (isYes(text) || isNext(text))) return current ? advance() : say([{ k: "ask_need" }]);
    if (short && isNo(text)) return say([{ k: current ? "step_hint" : "bye" }]);

    if (isThanks(text)) return say([{ k: "bye" }]);
    if (isGreeting(text)) return say([{ k: "capabilities" }, ...(current ? prompt(true) : [{ k: "ask_need", s: true }])]);

    /* questions the branch has written answers for */
    const faq = matchFaq(config, text, s.serviceId);
    if (faq) return answer([{ k: "faq", p: { id: faq.serviceId, q: faq.faqId } }, ...(detectInfo(text) === "safety" ? [{ k: "safety" }] : [])]);

    const info = detectInfo(text);
    // "I forgot my ATM PIN" is a request for the PIN service, whose steps carry the same warning.
    if (info && !(info === "safety" && match.ids.length)) return answer([{ k: info }]);

    /* "I don't have a PAN card" */
    if (current && isMissing(text)) {
      const doc = matchDocument(current, text);
      if (doc) return answer([{ k: "doc_info", p: { id: current.id, doc } }]);
    }

    /* a named section or counter */
    const place = matchLocation(config, text);
    if (place && (!match.ids.length || /counter|काउंटर|కౌంటర్/i.test(text))) {
      if ("missing" in place) return answer([{ k: "place_missing", p: { name: place.missing } }]);
      return answer([{ k: "place", p: { loc: place.location.id } }], place.location.id);
    }

    /* "where is the …" about something that is not a service: use the sections' tasks, never guess */
    if (!match.ids.length && asksWhere(text)) {
      const at = matchFunction(config, text);
      if (at) return answer([{ k: "place", p: { loc: at.id } }], at.id);
      if (topic === "location" && !isGenericWhere(text) && !match.unavailable) return answer([{ k: "unknown" }], null, { unknown: true });
    }

    /* a banking service */
    if (match.ids.length && !(current && match.ids.includes(current.id))) {
      if (match.ids.length > 1) {
        s.detour = { kind: "choose", serviceIds: match.ids.slice(0, 4), step: topic && topic !== "fields" ? topic : "overview" };
        return say([{ k: "choose", p: { ids: match.ids.slice(0, 4).join(",") } }]);
      }
      const target = findService(config, match.ids[0])!;
      const at = topicStep(target, topic) ?? "overview";
      if (current && s.step !== "complete") {
        // Mid-journey: answer the question, or ask before leaving the current service.
        if (topic === "location") {
          return answer([{ k: "location", p: { id: target.id } }], locationsFor(config, target.id)[0]?.id ?? null);
        }
        if (topic === "documents") return answer([{ k: "documents", p: { id: target.id }, s: true }]);
        s.detour = { kind: "switch", serviceId: target.id, step: at };
        return say([{ k: "switch_ask", p: { id: target.id } }]);
      }
      return startService(target.id, at);
    }
    if (match.unavailable) return answer([{ k: "unavailable", p: { name: match.unavailable } }]);

    /* a question about the current service */
    if (current) {
      const at = topicStep(current, topic);
      if (at) return goTo(at);
      if (topic) return answer([{ k: "no_step", p: { id: current.id } }]);
      if (match.ids.length) return say([{ k: "already" }, ...prompt()]);
      const doc = matchDocument(current, text);
      if (doc) return answer([{ k: "doc_info", p: { id: current.id, doc } }]);
      if (!isNo(text) && (isYes(text) || isNext(text))) return advance();
      if (isNo(text)) return say([{ k: "step_hint" }]);
      if (wordCount(text) >= 4) return answer([{ k: "unknown" }], null, { unknown: true });
      return say([{ k: "not_sure" }, { k: "step_hint" }], { unknown: true });
    }
    if (topic) return say([{ k: "which_service" }]);
    if (wordCount(text) >= 4) return say([{ k: "unknown" }, { k: "ask_need", s: true }], { unknown: true });
    return say([{ k: "need_unclear" }], { unknown: true });
  }

  return say([{ k: "not_sure" }]);
}

/** Progress shown at the top of the assistant. */
export const PROGRESS = ["need", "overview", "documents", "form", "location", "complete"] as const;
export type ProgressStep = (typeof PROGRESS)[number] | "branch";

export function progressOf(config: Snapshot, s: SessionState): { steps: ProgressStep[]; index: number } {
  const service = findService(config, s.serviceId);
  const kinds: StepKind[] = service ? stepsFor(service) : ["overview", "documents", "form", "location", "complete"];
  const mid = kinds.filter((x): x is Exclude<StepKind, "fields"> => x !== "fields");
  const steps: ProgressStep[] = [...(config.requireBranchId ? ["branch" as const] : []), "need", ...mid];
  const at: ProgressStep =
    s.stage === "branchId" || s.stage === "branchConfirm" ? "branch"
      : s.stage === "need" ? "need"
      : s.step === "fields" ? "form" : s.step;
  return { steps, index: Math.max(0, steps.indexOf(at)) };
}

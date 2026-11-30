"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { cleanInput, initialState, progressOf, reconcile, step } from "@/lib/engine";
import { redact } from "@/lib/redact";
import { ctxFor, renderAll } from "@/lib/messages";
import { deviceLang, listenLang } from "@/lib/language";
import { RATE } from "@/lib/voice";
import { LANGS, speechLang, type ChatMsg, type EngineInput, type Lang, type SessionState, type Snapshot } from "@/lib/types";
import { t, type UiKey } from "@/lib/ui";
import { useSpeech } from "@/hooks/useSpeech";
import { BankAvatar } from "@/components/ui";
import { Alert, ChevronLeft, Globe, Mic, Person, Restart, Send, Speaker, StopIcon } from "@/components/Icons";
import Panels from "./Panels";

const RESUME_FOR = 2 * 60 * 60_000;
let seq = 0;
const uid = () => `${Date.now().toString(36)}-${seq++}`;

interface Saved { version: string; at: number; session: SessionState; messages: ChatMsg[] }

export default function Assistant({ config, preview }: { config: Snapshot; preview: boolean }) {
  const speech = useSpeech();
  const store = `branchvoice.visit.${config.scannerId}${preview ? ".preview" : ""}`;
  const [started, setStarted] = useState(false);
  const [session, setSession] = useState<SessionState>(initialState);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [ai, setAi] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [askRestart, setAskRestart] = useState(false);
  const [ready, setReady] = useState(false);
  const [expanded, setExpanded] = useState(false);
  /** The device's own language: where the microphone starts before anything has been heard. */
  const [preferred, setPreferred] = useState<Lang>("en");
  const sessionRef = useRef(session);
  const messagesRef = useRef(messages);
  const lastSpoken = useRef<{ text: string; lang: Lang; rate: number } | null>(null);

  const lang: Lang = session.lang ?? "en";

  const commit = (s: SessionState, msgs: ChatMsg[]) => {
    sessionRef.current = s;
    messagesRef.current = msgs;
    setSession(s);
    setMessages(msgs);
    try { localStorage.setItem(store, JSON.stringify({ version: config.version, at: Date.now(), session: s, messages: msgs.slice(-40) } satisfies Saved)); } catch {}
  };

  const say = useCallback((text: string, l: Lang, rate = RATE.normal) => {
    lastSpoken.current = { text, lang: l, rate };
    speech.speak(text, speechLang(l), { rate });
  }, [speech]);

  /* A refresh resumes where the visitor was; a changed configuration is re-checked. */
  useEffect(() => {
    setPreferred(deviceLang(navigator.languages ?? []));
    fetch("/api/chat").then((r) => r.json()).then((d) => setAi(!!d.ai)).catch(() => setAi(false));
    try {
      const saved = JSON.parse(localStorage.getItem(store) ?? "null") as Saved | null;
      // A visit saved at the old "choose a language" step is not worth resuming.
      if (saved?.session && saved.messages?.length && (saved.session.stage as string) !== "language" && Date.now() - saved.at < RESUME_FOR) {
        const s = saved.version === config.version ? { ...initialState(config), ...saved.session } : reconcile(config, saved.session);
        const msgs = saved.version === config.version
          // Conversations saved by an earlier version are cleaned before being shown again.
          ? saved.messages.map((m) => (m.role === "user" ? { ...m, text: redact(m.text).text } : m))
          : [{ id: uid(), role: "assistant" as const, text: renderAll([{ k: s.stage === "service" ? "resume" : "ask_need" }], ctxFor(config, s)) }];
        commit(s, msgs);
        setStarted(true);
      }
    } catch {}
    try { localStorage.setItem("branchvoice.lastScanner", config.scannerId); } catch {}
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const begin = () => {
    const s = initialState(config);
    const text = renderAll(s.lastSay, ctxFor(config, s));
    commit(s, [{ id: uid(), role: "assistant", text }]);
    setStarted(true);
    say(text, "en"); // started by a tap, so the browser allows audio
  };

  /* ---------- the single entry point for voice, text and buttons ---------- */
  const dispatch = useCallback(async (input: EngineInput, userLabel?: string) => {
    speech.setError(null);
    const before = sessionRef.current;
    let msgs = messagesRef.current;
    // Only the cleaned words are shown, saved or sent. The engine applies the same filter itself.
    const safe = cleanInput(before.stage, input).input;
    const shown = userLabel ?? safe.text;
    if (shown) msgs = [...msgs, { id: uid(), role: "user", text: shown, via: input.via ?? "button" }];

    const r = step(config, before, input);
    if (r.effects?.includes("stopSpeech")) speech.stopSpeaking();
    if (r.effects?.includes("restart")) {
      speech.stopSpeaking();
      const text = renderAll(r.say, ctxFor(config, r.state));
      commit(r.state, [{ id: uid(), role: "assistant", text }]);
      say(text, "en");
      return;
    }

    let next = r.state;
    let text = renderAll(r.say, ctxFor(config, next));

    // AI mode: a server-side model answers free-form questions, grounded in this scanner's configuration.
    if (r.unknown && ai && safe.text) {
      commit(before, msgs);
      setBusy(true);
      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            scannerId: config.scannerId, preview, question: safe.text, lang: next.lang, mixed: next.mixed,
            serviceId: before.serviceId, step: before.step,
            history: messagesRef.current.slice(-6).map((m) => ({ role: m.role, text: m.text })),
          }),
        });
        const d = await res.json();
        if (res.status === 429 && d.error) {
          text = `${text} ${d.error}`;
        } else if (d.serviceId && before.stage === "need") {
          const heard = { ...before, lang: next.lang, mixed: next.mixed, langLocked: next.langLocked, listen: null, misses: 0 };
          const r2 = step(config, heard, { action: `service:${d.serviceId}` });
          next = r2.state;
          text = renderAll(r2.say, ctxFor(config, next));
        } else if (d.reply) {
          const say = r.say.filter((v) => v.k === "privacy" || v.k === "resume");
          const ctx = ctxFor(config, next);
          text = [renderAll(say.filter((v) => v.k === "privacy"), ctx), d.reply, renderAll(say.filter((v) => v.k === "resume"), ctx)].filter(Boolean).join(" ");
        }
      } catch { /* keep the built-in answer */ }
      setBusy(false);
    }

    if (text) { msgs = [...msgs, { id: uid(), role: "assistant", text }]; setExpanded(false); }
    commit(next, msgs);
    if (text && !r.effects?.includes("silent")) {
      say(text, next.lang ?? "en", r.effects?.includes("slow") ? RATE.slow : RATE.normal);
      if (window.scrollY > 40) window.scrollTo({ top: 0, behavior: "smooth" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ai, config, preview, say, speech]);

  const act = useCallback((action: string, label: string) => { dispatch({ action, via: "button" }, label || undefined); }, [dispatch]);

  /** `force` (the Try again button) tries the microphone even where it has already failed for good. */
  const listen = (force = false) => {
    if (speech.listening || speech.starting) return speech.stopListening();
    const heardAs = listenLang(sessionRef.current, preferred);
    speech.listen(speechLang(heardAs), (h) => dispatch({ text: h.text, alternatives: h.alternatives, confidence: h.confidence, heardAs, via: "voice" }), force);
  };
  const sendText = (e: React.FormEvent) => {
    e.preventDefault();
    const v = draft.trim();
    if (!v) return;
    setDraft("");
    dispatch({ text: v, via: "text" });
  };
  const replay = () => {
    const l = lastSpoken.current;
    if (l) speech.speak(l.text, speechLang(l.lang), { rate: l.rate });
    else {
      const last = [...messages].reverse().find((m) => m.role === "assistant");
      if (last) say(last.text, lang);
    }
  };

  if (!ready) return <div className="min-h-dvh" />;

  const badge = preview ? t("previewBadge", lang) : config.demo ? t("sampleBadge", lang) : null;
  const exit = (config.demo || preview) && (
    <Link href={preview ? `/scanners/${config.scannerId}` : "/"} onClick={() => speech.stopSpeaking()} className="flex min-h-[44px] shrink-0 items-center gap-1 text-sm font-semibold underline underline-offset-4">
      <ChevronLeft width={20} height={20} /> {t(preview ? "backToScanner" : "backToDash", lang)}
    </Link>
  );
  const banner = badge && (
    <div className="flex items-center justify-between gap-3 border-b border-line bg-brand-soft px-4 text-brand-dark">
      <span className="truncate py-1.5 text-xs font-semibold">{badge}</span>{exit}
    </div>
  );

  if (!started) {
    const place = [config.branch.city, config.branch.state].filter(Boolean).join(", ");
    return (
      <div className="flex min-h-dvh flex-col bg-white">
        {banner}
        <main className="bv-in mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-8 text-center">
          <div className="flex justify-center"><BankAvatar name={config.bank.name} logo={config.bank.logo} size={72} /></div>
          <h1 className="mt-4 text-[26px] font-bold leading-tight">{config.bank.name}</h1>
          <p className="mt-1 text-lg text-ink-soft">{config.branch.name}</p>
          {place && <p className="text-base text-ink-mute">{place}</p>}
          <p className="mt-6 text-[19px] leading-relaxed">Get help with your bank work: what to bring, how to fill the form and where to go.</p>
          <p className="mt-2 text-lg font-semibold text-ink-soft">English · తెలుగు · हिन्दी</p>
          <p className="mt-1 text-base text-ink-soft">Just speak the way you normally do, even mixed with English.</p>
          <button className="btn-primary btn-lg mt-7 w-full !min-h-[64px] text-xl" onClick={begin}><Mic width={24} height={24} /> {t("start", "en")}</button>
          <p className="mt-3 text-base text-ink-mute">Turn up your volume. You can speak, type or tap.</p>
          <p className="mt-8 border-t border-line pt-4 text-sm text-ink-mute">BranchVoice never asks for your OTP, PIN or password.</p>
        </main>
      </div>
    );
  }

  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");
  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  const prog = progressOf(config, session);
  const voice = speech.canSpeak(speechLang(lang));
  const status = speech.starting ? t("starting", lang) : speech.listening ? t(speech.hearing ? "hearing" : "listening", lang) : busy ? t("thinking", lang) : speech.speaking ? t("speaking", lang) : t("tapToSpeak", lang);
  const actions = dockActions(session);
  const native = (l: Lang) => LANGS.find((x) => x.id === l)!.native;
  const micLang = native(listenLang(session, preferred));

  const stepName = t(`p_${prog.steps[prog.index]}` as UiKey, lang);
  const micLabel = speech.starting || speech.listening ? t("micDone", lang) : t("speak", lang);

  return (
    <div className="min-h-dvh pb-[240px]">
      <header className="sticky top-0 z-20 border-b border-line bg-white">
        {banner}
        <div className="mx-auto flex max-w-5xl items-center gap-2.5 px-3 py-2 sm:px-4">
          <BankAvatar name={config.bank.name} logo={config.bank.logo} size={38} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[16px] font-bold leading-tight">{config.bank.name}</p>
            <p className="truncate text-xs text-ink-mute">{config.branch.name}{ai && <span className="ml-1.5 rounded bg-ok-soft px-1.5 py-0.5 text-xs font-bold text-ok">{t("aiMode", lang)}</span>}</p>
          </div>
          {/* Optional: the language normally follows the visitor's own words. */}
          <button className="btn-ghost !min-h-[48px] !px-2.5" onClick={() => act("langPicker", t("language", lang))} aria-label={`${t("language", lang)}: ${session.langLocked ? "" : `${t("autoLang", lang)} `}${session.lang ? native(session.lang) : ""}`}>
            <Globe className="max-sm:hidden" width={18} height={18} />
            <span className="flex flex-col items-center leading-tight">
              <span>{session.lang ? native(session.lang) : "Auto"}</span>
              {session.lang && !session.langLocked && <span className="text-[11px] font-semibold text-ink-mute">Auto</span>}
            </span>
          </button>
          <button className="btn-ghost !min-h-[48px] !min-w-[48px] !px-2.5" onClick={() => setAskRestart(true)} aria-label={t("restart", lang)} title={t("restart", lang)}>
            <Restart width={18} height={18} /><span className="hidden sm:inline">{t("restart", lang)}</span>
          </button>
        </div>
        <div className="h-1 bg-line" role="progressbar" aria-label={stepName} aria-valuemin={1} aria-valuemax={prog.steps.length} aria-valuenow={prog.index + 1}>
          <div className="h-full bg-brand transition-[width]" style={{ width: `${((prog.index + 1) / prog.steps.length) * 100}%` }} />
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl gap-4 px-3 pt-3 sm:px-4 md:grid-cols-[1fr_1.15fr] md:gap-6 md:pt-6">
        <section className="min-w-0 space-y-3 md:sticky md:top-[130px] md:self-start">
          <p className={`text-sm font-semibold text-ink-mute ${lastUser ? "max-md:sr-only" : ""}`}>{t("stepOf", lang)} {prog.index + 1}/{prog.steps.length} · <span className="text-brand-dark">{stepName}</span></p>
          {lastUser && (
            <p className="bv-in truncate text-base text-ink-mute">
              <span className="font-semibold">{t("youSaid", lang)}:</span> <span className="text-ink-soft">“{lastUser.text}”</span>
            </p>
          )}
          <div className="card p-4 sm:p-5">
            <div aria-live="polite">
              <p key={lastAssistant?.id} data-testid="assistant-message" className={`bv-in text-[18px] leading-relaxed md:text-[20px] ${expanded ? "" : "max-md:line-clamp-3"}`}>
                {busy ? <span className="text-ink-mute">{t("thinking", lang)}</span> : lastAssistant?.text}
              </p>
            </div>
            {!busy && (lastAssistant?.text.length ?? 0) > 100 && (
              <button className="link !min-h-[40px] text-base md:!hidden" onClick={() => setExpanded((v) => !v)} aria-expanded={expanded}>{expanded ? t("readLess", lang) : t("readMore", lang)}</button>
            )}
            <div className="mt-2 grid auto-cols-fr grid-flow-col gap-2 border-t border-line pt-3 [&>button]:!px-1.5 [&>button]:!text-sm [&>button]:leading-tight sm:[&>button]:!text-base">
              {speech.speaking
                ? <button className="chip" onClick={speech.stopSpeaking}><StopIcon width={17} height={17} /> {t("stop", lang)}</button>
                : <button className="chip" onClick={replay} disabled={!speech.ttsSupported}><Speaker width={17} height={17} /> {t("replay", lang)}</button>}
              <button className="chip" onClick={() => act("simplify", t("simpler", lang))}>{t("simpler", lang)}</button>
              <button className="chip" onClick={() => act("human", t("staff", lang))}><Person width={17} height={17} /> {t("staff", lang)}</button>
            </div>
            {voice === false && <p className="mt-3 rounded-lg bg-paper p-2.5 text-sm text-ink-soft">{t("noVoice", lang)}</p>}
            {voice !== false && speech.ttsBlocked && <p role="status" className="mt-3 rounded-lg bg-paper p-2.5 text-sm text-ink-soft">{t("ttsBlocked", lang)}</p>}
          </div>
        </section>
        <section className="min-w-0"><Panels config={config} s={session} act={act} /></section>
        <div className="min-w-0 space-y-2">
          {messages.length > 2 && (
            <button className="link text-sm" onClick={() => setShowHistory((v) => !v)} aria-expanded={showHistory}>{showHistory ? t("hideHistory", lang) : `${t("showHistory", lang)} (${messages.length})`}</button>
          )}
          {showHistory && (
            <ol className="card max-h-[45vh] space-y-2.5 overflow-y-auto p-4">
              {messages.map((m) => (
                <li key={m.id} className={`flex ${m.role === "user" ? "justify-end" : ""}`}>
                  <span className={`max-w-[85%] rounded-xl px-3.5 py-2 text-[16px] leading-snug ${m.role === "user" ? "bg-brand text-white" : "bg-paper"}`}>{m.text}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </main>

      {/* input dock: the next action, then voice and text */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white shadow-dock" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div className="mx-auto max-w-3xl px-3 pb-2 pt-2.5 sm:px-4">
          {speech.error && (
            <div role="alert" className="mb-2 flex items-start gap-2 rounded-lg bg-bad-soft p-2.5 text-sm text-bad">
              <Alert className="mt-0.5 shrink-0" width={17} height={17} />
              <span className="flex-1">{t(`e_${speech.error}` as UiKey, lang)}</span>
              {/* No "Try again" where trying again cannot work. */}
              {!["unsupported", "insecure", "brave", "language"].includes(speech.error) && <button className="btn-ghost shrink-0" onClick={() => listen(true)}>{t("retry", lang)}</button>}
            </div>
          )}
          {actions.length > 0 && (
            <div className="mb-2 flex gap-2">
              {actions.map((c) => <button key={c.action} className={`${c.primary ? "btn-primary flex-[1.4] !text-lg" : c.action === "another" ? "btn-ghost flex-[1.5] !text-sm sm:!text-base" : "btn-ghost flex-1 !text-base"} !px-2 leading-tight`} onClick={() => act(c.action, t(c.label, lang))}>{t(c.label, lang)}</button>)}
            </div>
          )}
          <div className="flex items-stretch gap-2">
            <form onSubmit={sendText} className="flex min-w-0 flex-1 items-center gap-1 rounded-xl border border-edge bg-white pl-3 pr-1 focus-within:border-brand focus-within:ring-4 focus-within:ring-brand-ring">
              <input value={draft} onChange={(e) => { setDraft(e.target.value); if (speech.speaking && e.target.value.length === 1) speech.stopSpeaking(); }}
                placeholder={t(session.stage === "branchId" ? "typeId" : "typeHere", lang)} aria-label={t(session.stage === "branchId" ? "typeId" : "typeHere", lang)} enterKeyHint="send"
                className="min-h-[56px] min-w-0 flex-1 bg-transparent py-2 text-[17px] outline-none placeholder:text-ink-mute" />
              {draft.trim() && <button type="submit" className="btn-soft !min-h-[48px] !px-3" disabled={busy} aria-label={t("send", lang)}><Send width={19} height={19} /></button>}
            </form>
            <button onClick={() => listen()} disabled={busy} aria-label={speech.starting ? t("starting", lang) : speech.listening ? t("listening", lang) : t("speak", lang)} aria-pressed={speech.listening}
              className={`flex min-h-[64px] w-[116px] shrink-0 flex-col items-center justify-center rounded-xl px-1 text-base font-bold leading-tight text-white focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring disabled:opacity-50 ${speech.listening ? "bg-bad" : speech.starting ? "bg-brand-dark" : "bg-brand hover:bg-brand-dark"} ${speech.recSupported && !speech.recBlocked ? "" : "opacity-60"}`}>
              {speech.listening ? <span className={`bv-bars flex h-7 items-center ${speech.hearing ? "" : "idle"}`} aria-hidden><span /><span /><span /><span /><span /></span> : <Mic width={28} height={28} />}
              <span>{micLabel}</span>
            </button>
          </div>
          <p className="mt-1.5 flex flex-wrap justify-center gap-x-1.5 text-sm text-ink-soft" aria-live="polite">
            <span className="min-w-0 truncate">{speech.listening && speech.interim ? `“${redact(speech.interim).text}”` : status}</span>
            <span className="shrink-0 font-semibold text-ink-mute" data-testid="mic-language">· {t("micLang", lang)}: {micLang}</span>
          </p>
        </div>
      </div>

      {askRestart && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-ink/40 p-4 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="rs-title">
          <div className="card bv-in w-full max-w-sm p-6">
            <h2 id="rs-title" className="text-xl font-bold">{t("restartTitle", lang)}</h2>
            <p className="mt-2 text-[16px] text-ink-soft">{t("restartBody", lang)}</p>
            <div className="mt-5 grid gap-2">
              <button className="btn-primary btn-lg" autoFocus onClick={() => { setAskRestart(false); dispatch({ action: "restart:confirm", via: "button" }); }}>{t("restartYes", lang)}</button>
              <button className="btn-ghost btn-lg" onClick={() => setAskRestart(false)}>{t("cancel", lang)}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** The few buttons that matter right now. Everything here can also be spoken or typed. */
function dockActions(s: SessionState): { action: string; label: UiKey; primary?: boolean }[] {
  if (s.pendingRestart) return [{ action: "no", label: "no" }, { action: "yes", label: "yes", primary: true }];
  if (s.detour) {
    if (s.detour.kind === "switch") return [{ action: "no", label: "no" }, { action: "yes", label: "yes", primary: true }];
    // The panel above already offers the languages or the services to choose from.
    if (s.detour.kind === "language" || s.detour.kind === "choose") return [];
    return [{ action: "resume", label: "continue", primary: true }];
  }
  // Language, Branch ID and service choices have their own large buttons in the panel.
  if (s.stage !== "service") return [];
  if (s.step === "complete") return [{ action: "back", label: "back" }, { action: "another", label: "anotherQ", primary: true }];
  return [{ action: "back", label: "back" }, { action: "another", label: "anotherQ" }, { action: "next", label: "next", primary: true }];
}

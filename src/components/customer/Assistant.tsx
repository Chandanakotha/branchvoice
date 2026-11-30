"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { cleanInput, initialState, progressOf, reconcile, step } from "@/lib/engine";
import { redact } from "@/lib/redact";
import { renderAll } from "@/lib/messages";
import { LANGS, speechLang, type ChatMsg, type EngineInput, type Lang, type SessionState, type Snapshot } from "@/lib/types";
import { t, type UiKey } from "@/lib/ui";
import { useSpeech } from "@/hooks/useSpeech";
import { BankAvatar } from "@/components/ui";
import { Alert, ChevronLeft, Globe, Mic, Person, Replay, Restart, Send, Speaker, StopIcon } from "@/components/Icons";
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
  const sessionRef = useRef(session);
  const messagesRef = useRef(messages);
  const lastSpoken = useRef<{ text: string; lang: Lang; rate: number } | null>(null);
  const msgRef = useRef<HTMLDivElement>(null);

  const lang: Lang = session.lang ?? "en";

  const commit = (s: SessionState, msgs: ChatMsg[]) => {
    sessionRef.current = s;
    messagesRef.current = msgs;
    setSession(s);
    setMessages(msgs);
    try { localStorage.setItem(store, JSON.stringify({ version: config.version, at: Date.now(), session: s, messages: msgs.slice(-40) } satisfies Saved)); } catch {}
  };

  const say = useCallback((text: string, l: Lang, rate = 0.95) => {
    lastSpoken.current = { text, lang: l, rate };
    speech.speak(text, speechLang(l), { rate });
  }, [speech]);

  /* A refresh resumes where the visitor was; a changed configuration is re-checked. */
  useEffect(() => {
    fetch("/api/chat").then((r) => r.json()).then((d) => setAi(!!d.ai)).catch(() => setAi(false));
    try {
      const saved = JSON.parse(localStorage.getItem(store) ?? "null") as Saved | null;
      if (saved?.session?.lang && Date.now() - saved.at < RESUME_FOR) {
        const s = saved.version === config.version ? saved.session : reconcile(config, saved.session);
        const msgs = saved.version === config.version
          // Conversations saved by an earlier version are cleaned before being shown again.
          ? saved.messages.map((m) => (m.role === "user" ? { ...m, text: redact(m.text).text } : m))
          : [{ id: uid(), role: "assistant" as const, text: renderAll([{ k: s.stage === "service" ? "resume" : "ask_need" }], { lang: s.lang ?? "en", config }) }];
        commit(s, msgs);
        setStarted(true);
      }
    } catch {}
    try { localStorage.setItem("branchvoice.lastScanner", config.scannerId); } catch {}
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const begin = () => {
    const s = initialState();
    const text = renderAll(s.lastSay, { lang: "en", config });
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
      const text = renderAll(r.say, { lang: "en", config });
      commit(r.state, [{ id: uid(), role: "assistant", text }]);
      say(text, "en");
      return;
    }

    let next = r.state;
    let text = renderAll(r.say, { lang: next.lang ?? "en", config });

    // AI mode: a server-side model answers free-form questions, grounded in this scanner's configuration.
    if (r.unknown && ai && safe.text) {
      commit(before, msgs);
      setBusy(true);
      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            scannerId: config.scannerId, preview, question: safe.text, lang: before.lang ?? "en",
            serviceId: before.serviceId, step: before.step,
            history: messagesRef.current.slice(-6).map((m) => ({ role: m.role, text: m.text })),
          }),
        });
        const d = await res.json();
        if (res.status === 429 && d.error) {
          text = `${text} ${d.error}`;
        } else if (d.serviceId && before.stage === "need") {
          const r2 = step(config, before, { action: `service:${d.serviceId}` });
          next = r2.state;
          text = renderAll(r2.say, { lang: next.lang ?? "en", config });
        } else if (d.reply) {
          const say = r.say.filter((v) => v.k === "privacy" || v.k === "resume");
          const ctx = { lang: next.lang ?? "en", config };
          text = [renderAll(say.filter((v) => v.k === "privacy"), ctx), d.reply, renderAll(say.filter((v) => v.k === "resume"), ctx)].filter(Boolean).join(" ");
        }
      } catch { /* keep the built-in answer */ }
      setBusy(false);
    }

    if (text) { msgs = [...msgs, { id: uid(), role: "assistant", text }]; setExpanded(false); }
    commit(next, msgs);
    if (text && !r.effects?.includes("silent")) {
      say(text, next.lang ?? "en", r.effects?.includes("slow") ? 0.8 : 0.95);
      if (window.scrollY > 40) window.scrollTo({ top: 0, behavior: "smooth" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ai, config, preview, say, speech]);

  const act = useCallback((action: string, label: string) => { dispatch({ action, via: "button" }, label || undefined); }, [dispatch]);

  const listen = () => {
    if (speech.listening || speech.starting) return speech.stopListening();
    speech.listen(speechLang(sessionRef.current.lang), (h) => dispatch({ text: h.text, alternatives: h.alternatives, confidence: h.confidence, via: "voice" }));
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
    <Link href={preview ? `/scanners/${config.scannerId}` : "/"} onClick={() => speech.stopSpeaking()} className="-my-1.5 flex min-h-[48px] shrink-0 items-center gap-1 px-2 text-sm font-semibold text-white underline underline-offset-4">
      <ChevronLeft width={20} height={20} /> {t(preview ? "backToScanner" : "backToDash", lang)}
    </Link>
  );
  const banner = badge && (
    <div className="flex items-center justify-between gap-3 bg-ink px-4 py-1.5 text-white">
      <span className="truncate text-xs font-semibold">{badge}</span>{exit}
    </div>
  );

  if (!started) {
    return (
      <div className="flex min-h-dvh flex-col">
        {banner}
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-10 text-center">
          <div className="card bv-in p-7">
            <div className="flex justify-center"><BankAvatar name={config.bank.name} logo={config.bank.logo} size={72} /></div>
            <h1 className="mt-4 text-[26px] font-bold leading-tight">{config.bank.name}</h1>
            <p className="mt-1 text-lg text-ink-soft">{config.branch.name}</p>
            <p className="text-base text-ink-mute">{[config.branch.city, config.branch.state].filter(Boolean).join(", ")}</p>
            <p className="mt-5 text-[17px] text-ink-soft">Speak or type to find out what to bring, how to fill the form and which counter to go to.</p>
            <p className="mt-2 text-base text-ink-mute">English · తెలుగు · हिन्दी</p>
            <button className="btn-primary btn-lg mt-6 w-full !min-h-[60px] text-lg" onClick={begin}><Mic /> {t("start", "en")}</button>
            <p className="mt-3 text-sm text-ink-mute">Sound will play. Turn up your volume.</p>
          </div>
          <p className="mt-4 text-xs text-ink-mute">BranchVoice never asks for your OTP, PIN or password.</p>
        </main>
      </div>
    );
  }

  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");
  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  const prog = progressOf(config, session);
  const voice = speech.canSpeak(speechLang(lang));
  const status = speech.starting ? t("starting", lang) : speech.listening ? t(speech.hearing ? "hearing" : "listening", lang) : busy ? t("thinking", lang) : speech.speaking ? t("speaking", lang) : t("tapToSpeak", lang);
  const chips = quickChips(session);

  return (
    <div className="min-h-dvh pb-[240px]">
      <header className="sticky top-0 z-20 border-b border-line bg-white">
        {banner}
        <div className="mx-auto flex max-w-5xl items-center gap-2.5 px-3 py-2.5 sm:px-4">
          <BankAvatar name={config.bank.name} logo={config.bank.logo} size={38} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[16px] font-bold leading-tight">{config.bank.name}</p>
            <p className="truncate text-xs text-ink-mute">{config.branch.name}{ai && <span className="ml-1.5 rounded bg-ok-soft px-1.5 py-0.5 text-xs font-bold text-ok">{t("aiMode", lang)}</span>}</p>
          </div>
          <button className="btn-ghost !min-h-[48px] !px-2.5" onClick={() => act("langPicker", t("language", lang))} aria-label={t("language", lang)}>
            <Globe width={18} height={18} /><span>{LANGS.find((l) => l.id === lang)!.native}</span>
          </button>
          <button className="btn-ghost !min-h-[48px] !px-2.5" onClick={() => setAskRestart(true)} aria-label={t("restart", lang)}>
            <Restart width={18} height={18} /><span className="hidden sm:inline">{t("restart", lang)}</span>
          </button>
        </div>
        <div className="mx-auto max-w-5xl px-3 pb-2.5 sm:px-4">
          <p className="text-xs font-semibold text-ink-soft">{t("stepOf", lang)} {prog.index + 1}/{prog.steps.length} · <span className="text-brand-dark">{t(`p_${prog.steps[prog.index]}` as UiKey, lang)}</span></p>
          <ol className="mt-1.5 flex gap-1" aria-label="Progress">
            {prog.steps.map((p, i) => <li key={p} title={t(`p_${p}` as UiKey, lang)} aria-current={i === prog.index ? "step" : undefined} className={`h-1.5 flex-1 rounded-full ${i < prog.index ? "bg-brand" : i === prog.index ? "bg-brand/60" : "bg-line"}`} />)}
          </ol>
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl gap-4 px-3 pt-4 sm:px-4 md:grid-cols-[1fr_1.15fr] md:gap-6 md:pt-6">
        <section className="min-w-0 space-y-3 md:sticky md:top-[180px] md:self-start">
          {lastUser && (
            <p className="bv-in text-base text-ink-mute">
              <span className="font-semibold">{t("youSaid", lang)}:</span>{" "}
              <span className="rounded-lg bg-white px-2 py-0.5 text-ink-soft ring-1 ring-line">“{lastUser.text}”</span>
            </p>
          )}
          <div ref={msgRef} className="card p-4 sm:p-5" aria-live="polite">
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-brand-dark">
              <Speaker width={18} height={18} /> BranchVoice
              {speech.speaking && <span className="bv-bars ml-1 text-brand" aria-hidden><span /><span /><span /><span /><span /></span>}
            </div>
            <p key={lastAssistant?.id} data-testid="assistant-message" className={`bv-in text-[19px] font-medium leading-relaxed md:text-[21px] ${expanded ? "" : "max-md:line-clamp-5"}`}>
              {busy ? <span className="text-ink-mute">{t("thinking", lang)}</span> : lastAssistant?.text}
            </p>
            {!busy && (lastAssistant?.text.length ?? 0) > 160 && (
              <button className="btn-soft mt-2 w-full md:!hidden" onClick={() => setExpanded((v) => !v)} aria-expanded={expanded}>{expanded ? t("readLess", lang) : t("readMore", lang)}</button>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {speech.speaking
                ? <button className="chip" onClick={speech.stopSpeaking}><StopIcon width={17} height={17} /> {t("stop", lang)}</button>
                : <button className="chip" onClick={replay} disabled={!speech.ttsSupported}><Replay width={17} height={17} /> {t("replay", lang)}</button>}
              {session.lang && <>
                <button className="chip" onClick={() => act("simplify", t("simpler", lang))}>{t("simpler", lang)}</button>
                <button className="chip" onClick={() => act("human", t("staff", lang))}><Person width={17} height={17} /> {t("staff", lang)}</button>
              </>}
            </div>
            {session.lang && voice === false && <p className="mt-3 rounded-lg bg-paper p-2.5 text-sm text-ink-soft">{t("noVoice", lang)}</p>}
          </div>
          <button className="btn-ghost w-full" onClick={() => setShowHistory((v) => !v)} aria-expanded={showHistory}>{showHistory ? t("hideHistory", lang) : t("showHistory", lang)} ({messages.length})</button>
          {showHistory && (
            <ol className="card max-h-[45vh] space-y-2.5 overflow-y-auto p-4">
              {messages.map((m) => (
                <li key={m.id} className={`flex ${m.role === "user" ? "justify-end" : ""}`}>
                  <span className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-[16px] leading-snug ${m.role === "user" ? "bg-brand text-white" : "bg-paper"}`}>{m.text}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
        <section className="min-w-0"><Panels config={config} s={session} act={act} /></section>
      </main>

      {/* input dock: voice and text, always available */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white shadow-dock" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div className="mx-auto max-w-5xl px-3 pb-2.5 pt-2.5 sm:px-4">
          {speech.error && (
            <div role="alert" className="mb-2 flex items-start gap-2 rounded-xl bg-bad-soft p-2.5 text-sm text-bad">
              <Alert className="mt-0.5 shrink-0" width={17} height={17} />
              <span className="flex-1">{t(`e_${speech.error}` as UiKey, lang)}</span>
              {speech.error !== "unsupported" && speech.error !== "insecure" && <button className="btn-ghost shrink-0" onClick={listen}>{t("retry", lang)}</button>}
            </div>
          )}
          {chips.length > 0 && (
            <div className="-mx-1 mb-2 flex gap-2 overflow-x-auto px-1 pb-0.5">
              {chips.map((c) => <button key={c.action} className={`chip shrink-0 ${c.primary ? "!border-brand !bg-brand !text-white" : ""}`} onClick={() => act(c.action, t(c.label, lang))}>{t(c.label, lang)}</button>)}
            </div>
          )}
          <div className="flex items-center gap-2.5">
            <form onSubmit={sendText} className="flex min-w-0 flex-1 items-center gap-2 rounded-2xl border border-line bg-paper py-1.5 pl-3 pr-1.5 focus-within:border-brand focus-within:ring-4 focus-within:ring-brand-ring">
              <input value={draft} onChange={(e) => { setDraft(e.target.value); if (speech.speaking && e.target.value.length === 1) speech.stopSpeaking(); }}
                placeholder={t("typeHere", lang)} aria-label={t("typeHere", lang)} enterKeyHint="send"
                className="min-h-[48px] min-w-0 flex-1 bg-transparent py-2 text-[18px] outline-none placeholder:text-ink-mute" />
              <button type="submit" className="btn-primary !min-h-[48px] !px-3.5" disabled={!draft.trim() || busy} aria-label={t("send", lang)}><Send width={19} height={19} /></button>
            </form>
            <button onClick={listen} disabled={busy} aria-label={speech.starting ? t("starting", lang) : speech.listening ? t("listening", lang) : t("tapToSpeak", lang)} aria-pressed={speech.listening}
              className={`relative flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-full text-white shadow-lg focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring disabled:opacity-50 ${speech.listening ? "bv-ring bg-bad text-bad" : speech.starting ? "animate-pulse bg-brand-dark" : "bg-brand hover:bg-brand-dark"} ${speech.recSupported ? "" : "opacity-60"}`}>
              <span className="relative text-white">{speech.listening ? <span className={`bv-bars ${speech.hearing ? "" : "idle"}`}><span /><span /><span /><span /><span /></span> : <Mic width={28} height={28} />}</span>
            </button>
          </div>
          <p className="mt-1 truncate text-center text-xs font-medium text-ink-soft" aria-live="polite">{speech.listening && speech.interim ? `“${redact(speech.interim).text}”` : status}</p>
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

/** Context-aware quick replies — the same things can always be spoken or typed. */
function quickChips(s: SessionState): { action: string; label: UiKey; primary?: boolean }[] {
  if (s.pendingRestart) return [{ action: "yes", label: "yes" }, { action: "no", label: "no" }];
  if (s.detour) {
    if (s.detour.kind === "switch") return [{ action: "yes", label: "yes", primary: true }, { action: "no", label: "no" }];
    if (s.detour.kind === "language") return [];
    return [{ action: "resume", label: "continue", primary: true }];
  }
  if (s.stage === "branchConfirm") return [{ action: "yes", label: "yes", primary: true }, { action: "no", label: "no" }];
  if (s.stage !== "service") return [];
  if (s.step === "complete") return [{ action: "another", label: "anotherQ", primary: true }, { action: "back", label: "back" }];
  return [{ action: "next", label: "next", primary: true }, { action: "back", label: "back" }, { action: "repeat", label: "replay" }, { action: "another", label: "anotherQ" }];
}

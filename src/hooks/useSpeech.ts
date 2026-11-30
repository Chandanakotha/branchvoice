"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { RATE, planSpeech, rankVoices } from "@/lib/voice";
import { joinSegments, type HeardResult, type Segment } from "@/lib/transcript";
import type { Lang } from "@/lib/types";

/**
 * Real voice I/O with the Web Speech API:
 *  - SpeechRecognition (Chrome / Edge / Android Chrome / Safari) for speech-to-text
 *  - speechSynthesis for text-to-speech
 * The recogniser has to be told one language before the visitor speaks and reports none back;
 * lib/language.ts works out the language from the words.
 * Every failure is surfaced as a typed error so the UI can explain it and fall back to typing.
 *
 * Brave exposes webkitSpeechRecognition, but has no speech service behind it: every attempt ends
 * with a "network" error a fraction of a second after the microphone opens. That is reported as
 * "brave" (or "service" in other browsers that behave the same way) rather than as a connection
 * problem, and the microphone is not offered again in that visit.
 */

export type MicError = "denied" | "unsupported" | "no-speech" | "no-mic" | "network" | "failed" | "insecure" | "brave" | "service" | "language";

export type { HeardResult };

/** How long to wait, in milliseconds: for speech to start, after a pause, mid-word, and in total. */
const WAIT = { start: 9000, pause: 2500, midSpeech: 4000, total: 30000 };
/** The recogniser must report that it started within this time, and end this soon after stop(). */
const WATCHDOG = { open: 6000, close: 3000 };
/** A "network" error this soon after starting, with nothing heard, means there is no speech service. */
const NO_SERVICE_WITHIN = 2000;
/** An utterance that has not started by then is retried once, then given up. */
const TTS_START_WITHIN = 3000;

/* Minimal typings — the Web Speech API is not in TypeScript's DOM lib. */
interface SRAlternative { transcript: string; confidence: number }
interface SRResult { isFinal: boolean; length: number; [i: number]: SRAlternative }
interface SREvent { resultIndex: number; results: { length: number; [i: number]: SRResult } }
interface SR {
  lang: string; continuous: boolean; interimResults: boolean; maxAlternatives: number;
  start(): void; stop(): void; abort(): void;
  onresult: ((e: SREvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  onspeechstart: (() => void) | null;
  onstart: (() => void) | null;
}

function getRecognitionCtor(): (new () => SR) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Brave identifies itself only through navigator.brave (its user agent says Chrome). */
function braveCheck(): Promise<boolean> {
  const b = (navigator as Navigator & { brave?: { isBrave?: () => Promise<boolean> } }).brave;
  if (typeof b?.isBrave !== "function") return Promise.resolve(false);
  return b.isBrave().then((v) => v === true, () => true);
}

export function useSpeech() {
  const [recSupported, setRecSupported] = useState(false);
  /** The browser has the recognition API but no working speech service (Brave). */
  const [recBlocked, setRecBlocked] = useState(false);
  const [ttsSupported, setTtsSupported] = useState(false);
  /** The browser refused to play speech (no tap on the page yet). Cleared when speech plays. */
  const [ttsBlocked, setTtsBlocked] = useState(false);
  const [listening, setListening] = useState(false);
  const [starting, setStarting] = useState(false);
  const [hearing, setHearing] = useState(false);
  const [interim, setInterim] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState<MicError | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const recRef = useRef<SR | null>(null);
  const isBrave = useRef(false);
  const blockedAs = useRef<MicError | null>(null);
  const speakToken = useRef(0);
  const timers = useRef<number[]>([]);
  // The browser can drop the events of an utterance that nothing refers to.
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  /** Voices that failed on this device (for example an online voice with no connection). */
  const failedVoices = useRef(new Set<string>());

  const clearTimers = () => { timers.current.forEach((t) => window.clearTimeout(t)); timers.current = []; };

  /** Closes the microphone and throws away anything it heard. */
  const dropListening = useCallback(() => {
    const rec = recRef.current;
    if (!rec) return;
    recRef.current = null;
    setStarting(false);
    setListening(false);
    setHearing(false);
    setInterim("");
    try { rec.abort(); } catch {}
  }, []);

  useEffect(() => {
    setRecSupported(!!getRecognitionCtor());
    braveCheck().then((v) => { isBrave.current = v; });
    const tts = typeof window !== "undefined" && "speechSynthesis" in window;
    setTtsSupported(tts);
    if (!tts) return;
    // Chrome and Brave fill the list in more than one step, firing voiceschanged each time.
    const load = () => setVoices(window.speechSynthesis.getVoices());
    load();
    window.speechSynthesis.addEventListener?.("voiceschanged", load);
    // A phone that locks or switches app stops the audio without telling the page.
    const hidden = () => {
      if (document.visibilityState !== "hidden") return;
      speakToken.current += 1;
      clearTimers();
      window.speechSynthesis.cancel();
      setSpeaking(false);
      dropListening();
    };
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.speechSynthesis.removeEventListener?.("voiceschanged", load);
      document.removeEventListener("visibilitychange", hidden);
      speakToken.current += 1;
      clearTimers();
      window.speechSynthesis.cancel();
      const rec = recRef.current;
      recRef.current = null;
      rec?.abort();
    };
  }, [dropListening]);

  /** Whether this device can speak the given language (null = unknown yet). */
  const canSpeak = useCallback(
    (lang: string): boolean | null => {
      if (!ttsSupported) return false;
      if (!voices.length) return null;
      return rankVoices(voices, lang).length > 0;
    },
    [ttsSupported, voices],
  );

  const stopSpeaking = useCallback(() => {
    speakToken.current += 1;
    clearTimers();
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeaking(false);
  }, []);

  /** Speaks sentence by sentence with the best voice available, moving to the next best if one fails. */
  const speak = useCallback(
    (text: string, lang: string, opts: { rate?: number } = {}) => {
      if (!ttsSupported || !text) return;
      const synth = window.speechSynthesis;
      // The assistant never talks into an open microphone: it would hear itself.
      dropListening();
      const token = ++speakToken.current;
      clearTimers();
      synth.cancel();
      // Read now rather than from state, which can be one voiceschanged behind.
      const list = synth.getVoices().length ? synth.getVoices() : voices;
      const has = (l: string) => !list.length || rankVoices(list, l).length > 0;
      // If voices are loaded and none matches (e.g. no Telugu voice installed), don't read Telugu with an English voice.
      if (!has(lang)) { setSpeaking(false); return; }
      // A sentence in another script uses that language's voice. Without one, English falls back to the main
      // voice, and other scripts are left on screen only.
      const parts = planSpeech(text, lang.split("-")[0] as Lang).flatMap((p) => (has(p.lang) ? [p] : p.lang.startsWith("en") ? [{ ...p, lang }] : []));
      const rate = opts.rate ?? RATE.normal;
      // "Speaking" is shown only once audio has really started.
      setSpeaking(false);
      if (!parts.length) return;

      const play = (i: number, retried = false) => {
        if (token !== speakToken.current) return;
        if (i >= parts.length) { setSpeaking(false); return; }
        clearTimers();
        const ranked = rankVoices(list, parts[i].lang);
        const voice = ranked.find((v) => !failedVoices.current.has(v.voiceURI)) ?? ranked[0];
        const u = new SpeechSynthesisUtterance(parts[i].text);
        u.lang = voice?.lang.replace("_", "-") ?? parts[i].lang;
        if (voice) u.voice = voice;
        u.rate = rate;
        u.pitch = 1;
        u.volume = 1;
        let settled = false;
        let started = false;
        const live = () => !settled && token === speakToken.current;
        const next = () => {
          if (!live()) return;
          settled = true;
          clearTimers();
          timers.current.push(window.setTimeout(() => play(i + 1), parts[i].pause));
        };
        const fail = () => {
          if (!live()) return;
          settled = true;
          clearTimers();
          if (voice && ranked.some((v) => v !== voice && !failedVoices.current.has(v.voiceURI))) {
            failedVoices.current.add(voice.voiceURI);
            synth.cancel();
            play(i);
          } else {
            synth.cancel();
            setSpeaking(false);
          }
        };
        u.onstart = () => {
          if (token !== speakToken.current) return;
          started = true;
          setSpeaking(true);
          setTtsBlocked(false);
        };
        u.onend = next;
        u.onerror = (e) => {
          if (e.error === "canceled" || e.error === "interrupted") return;
          // No tap on the page yet: nothing can play until there is one.
          if (e.error === "not-allowed") { if (live()) { settled = true; clearTimers(); setSpeaking(false); setTtsBlocked(true); } return; }
          fail();
        };
        utterance.current = u;
        synth.speak(u);
        // Chrome occasionally starts paused after a cancel().
        if (synth.paused) synth.resume();
        // Chrome and Brave sometimes drop an utterance queued straight after cancel(). An online voice that
        // never starts is replaced; a local one is tried once more.
        timers.current.push(window.setTimeout(() => {
          if (!live() || started || synth.speaking) return;
          if (voice && !voice.localService) fail();
          else if (!retried) { settled = true; clearTimers(); synth.cancel(); play(i, true); }
          else fail();
        }, TTS_START_WITHIN));
        // Some browsers occasionally never report the end of an utterance.
        timers.current.push(window.setTimeout(() => {
          if (!live()) return;
          if (!started) fail();
          else { next(); synth.cancel(); }
        }, 6000 + (parts[i].text.length * 160) / rate));
      };
      // The first sentence starts immediately, inside the tap that allowed audio.
      play(0);
    },
    [ttsSupported, voices, dropListening],
  );

  const stopListening = useCallback(() => {
    recRef.current?.stop();
    setStarting(false);
  }, []);

  /**
   * Listens once and calls onFinal with what was heard. `force` tries again even after the browser
   * has shown that it has no speech service.
   */
  const listen = useCallback(
    (lang: string, onFinal: (r: HeardResult) => void, force = false) => {
      setError(null);
      const Ctor = getRecognitionCtor();
      if (!Ctor) { setError("unsupported"); return; }
      if (typeof window !== "undefined" && !window.isSecureContext) { setError("insecure"); return; }
      // Known not to work here: say so without cutting the assistant off.
      if (blockedAs.current && !force) { setError(blockedAs.current); return; }
      // Interrupt: the user wants to talk, so the assistant stops speaking.
      stopSpeaking();
      dropListening();

      const rec = new Ctor();
      rec.lang = lang;
      // Single-utterance mode stops at the first pause and drops the rest of a code-mixed sentence.
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 3;
      let finals: Segment[] = [];
      /** Words heard after the last final piece, not yet marked final. */
      let tail = "";
      let failed: MicError | null = null;
      let opened = false;
      let heardAnything = false;
      let done = false;
      let silence = 0;
      let closing = 0;
      const startedAt = performance.now();
      // Events from an attempt that has since been replaced are ignored.
      const current = () => recRef.current === rec;

      /** Runs once, from onend or from a watchdog if the browser never sends onend. */
      const finish = () => {
        if (done) return;
        done = true;
        [silence, closing, limit, openWatch].forEach((t) => window.clearTimeout(t));
        if (!current()) return;
        recRef.current = null;
        setStarting(false);
        setListening(false);
        setHearing(false);
        // Words already recognised are used even if the connection then failed.
        const heard = joinSegments(finals);
        // Words still marked "not final" when the browser ended (stopped mid-sentence, or ended by the
        // browser itself) are what was said too. Their confidence is unknown, so the engine checks them.
        if (tail) {
          onFinal({
            text: [heard.text, tail].filter(Boolean).join(" "),
            alternatives: heard.alternatives.map((a) => `${a} ${tail}`),
            confidence: heard.text ? heard.confidence : 0,
          });
          return;
        }
        if (heard.text) { onFinal(heard); return; }
        setError(failed ?? "no-speech");
      };
      const stop = () => {
        try { rec.stop(); } catch {}
        window.clearTimeout(closing);
        closing = window.setTimeout(finish, WATCHDOG.close);
      };
      const waitFor = (ms: number) => { window.clearTimeout(silence); silence = window.setTimeout(stop, ms); };
      const limit = window.setTimeout(stop, WAIT.total);
      // A recogniser that never opens must not leave the button stuck on "Starting".
      const openWatch = window.setTimeout(() => {
        if (opened || done) return;
        failed = "failed";
        try { rec.abort(); } catch {}
        finish();
      }, WATCHDOG.open);

      rec.onstart = () => { if (current()) { opened = true; setStarting(false); setListening(true); waitFor(WAIT.start); } };
      rec.onspeechstart = () => { if (current()) { setHearing(true); stopSpeaking(); } };
      rec.onresult = (e) => {
        if (!current()) return;
        heardAnything = true;
        const segs: Segment[] = [];
        let now = "";
        for (let i = 0; i < e.results.length; i++) {
          const res = e.results[i];
          if (res.isFinal) segs.push({ alternatives: Array.from({ length: res.length }, (_, j) => res[j].transcript), confidence: res[0].confidence ?? 0 });
          else now += res[0].transcript;
        }
        finals = segs;
        tail = now.trim();
        setInterim([joinSegments(segs).text, tail].filter(Boolean).join(" "));
        waitFor(now.trim() ? WAIT.midSpeech : WAIT.pause);
      };
      rec.onerror = (e) => {
        if (e.error === "aborted") return;
        const map: Record<string, MicError> = {
          "not-allowed": "denied", "service-not-allowed": "service", "no-speech": "no-speech",
          "audio-capture": "no-mic", network: "network", "language-not-supported": "language",
        };
        failed = map[e.error] ?? "failed";
        // Brave (and some other Chromium browsers) fail every attempt like this while online.
        const instant = performance.now() - startedAt < NO_SERVICE_WITHIN && !heardAnything && navigator.onLine !== false;
        if (e.error === "network" && instant) failed = isBrave.current ? "brave" : "service";
        if (failed === "brave" || failed === "service") { blockedAs.current = failed; setRecBlocked(true); }
      };
      rec.onend = finish;
      recRef.current = rec;
      setInterim("");
      setListening(false);
      setStarting(true);
      try {
        rec.start();
      } catch {
        [limit, openWatch].forEach((t) => window.clearTimeout(t));
        recRef.current = null;
        setStarting(false);
        setError("failed");
      }
    },
    [stopSpeaking, dropListening],
  );

  return {
    recSupported, recBlocked, ttsSupported, ttsBlocked, listening, starting, hearing, interim, speaking, error, setError,
    listen, stopListening, speak, stopSpeaking, canSpeak,
  };
}

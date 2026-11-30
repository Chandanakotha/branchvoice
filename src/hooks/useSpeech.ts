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
 */

export type MicError = "denied" | "unsupported" | "no-speech" | "no-mic" | "network" | "failed" | "insecure";

export type { HeardResult };

/** How long to wait, in milliseconds: for speech to start, after a pause, mid-word, and in total. */
const WAIT = { start: 9000, pause: 2500, midSpeech: 4000, total: 30000 };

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

export function useSpeech() {
  const [recSupported, setRecSupported] = useState(false);
  const [ttsSupported, setTtsSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [starting, setStarting] = useState(false);
  const [hearing, setHearing] = useState(false);
  const [interim, setInterim] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState<MicError | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const recRef = useRef<SR | null>(null);
  const speakToken = useRef(0);
  const timers = useRef<number[]>([]);
  // The browser can drop the events of an utterance that nothing refers to.
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  /** Voices that failed on this device (for example an online voice with no connection). */
  const failedVoices = useRef(new Set<string>());

  const clearTimers = () => { timers.current.forEach((t) => window.clearTimeout(t)); timers.current = []; };

  useEffect(() => {
    setRecSupported(!!getRecognitionCtor());
    const tts = typeof window !== "undefined" && "speechSynthesis" in window;
    setTtsSupported(tts);
    if (!tts) return;
    const load = () => setVoices(window.speechSynthesis.getVoices());
    load();
    window.speechSynthesis.addEventListener?.("voiceschanged", load);
    return () => {
      window.speechSynthesis.removeEventListener?.("voiceschanged", load);
      speakToken.current += 1;
      clearTimers();
      window.speechSynthesis.cancel();
      const rec = recRef.current;
      recRef.current = null;
      rec?.abort();
    };
  }, []);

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
      const token = ++speakToken.current;
      clearTimers();
      synth.cancel();
      const has = (l: string) => !voices.length || rankVoices(voices, l).length > 0;
      // If voices are loaded and none matches (e.g. no Telugu voice installed), don't read Telugu with an English voice.
      if (!has(lang)) { setSpeaking(false); return; }
      // A sentence in another language uses that language's voice. Without one, English falls back to the main
      // voice, and other scripts are left on screen only.
      const parts = planSpeech(text, lang.split("-")[0] as Lang).flatMap((p) => (has(p.lang) ? [p] : p.lang.startsWith("en") ? [{ ...p, lang }] : []));
      const rate = opts.rate ?? RATE.normal;
      setSpeaking(parts.length > 0);

      const play = (i: number) => {
        if (token !== speakToken.current) return;
        if (i >= parts.length) { setSpeaking(false); return; }
        clearTimers();
        const ranked = rankVoices(voices, parts[i].lang);
        const voice = ranked.find((v) => !failedVoices.current.has(v.voiceURI)) ?? ranked[0];
        const u = new SpeechSynthesisUtterance(parts[i].text);
        u.lang = voice?.lang.replace("_", "-") ?? parts[i].lang;
        if (voice) u.voice = voice;
        u.rate = rate;
        u.pitch = 1;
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
        u.onstart = () => { started = true; };
        u.onend = next;
        u.onerror = (e) => {
          if (e.error === "canceled" || e.error === "interrupted") return;
          if (e.error === "not-allowed") { settled = true; setSpeaking(false); return; }
          fail();
        };
        utterance.current = u;
        synth.speak(u);
        // Chrome occasionally starts paused after a cancel().
        if (synth.paused) synth.resume();
        // An online voice that never starts is replaced.
        if (voice && !voice.localService) {
          timers.current.push(window.setTimeout(() => { if (!started && !synth.speaking) fail(); }, 3500));
        }
        // Some browsers occasionally never report the end of an utterance.
        timers.current.push(window.setTimeout(() => {
          if (!live()) return;
          if (!started && voice && !voice.localService) fail();
          else { next(); synth.cancel(); }
        }, 6000 + (parts[i].text.length * 160) / rate));
      };
      // The first sentence starts immediately, inside the tap that allowed audio.
      play(0);
    },
    [ttsSupported, voices],
  );

  const stopListening = useCallback(() => {
    recRef.current?.stop();
    setStarting(false);
  }, []);

  const listen = useCallback(
    (lang: string, onFinal: (r: HeardResult) => void) => {
      setError(null);
      const Ctor = getRecognitionCtor();
      if (!Ctor) { setError("unsupported"); return; }
      if (typeof window !== "undefined" && !window.isSecureContext) { setError("insecure"); return; }
      // Interrupt: the user wants to talk, so the assistant stops speaking.
      stopSpeaking();
      recRef.current?.abort();

      const rec = new Ctor();
      rec.lang = lang;
      // Single-utterance mode stops at the first pause and drops the rest of a code-mixed sentence.
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 3;
      let finals: Segment[] = [];
      let failed: MicError | null = null;
      let silence = 0;
      const finish = () => rec.stop();
      const waitFor = (ms: number) => { window.clearTimeout(silence); silence = window.setTimeout(finish, ms); };
      const limit = window.setTimeout(finish, WAIT.total);

      // Events from an attempt that has since been replaced are ignored.
      const current = () => recRef.current === rec;
      rec.onstart = () => { if (current()) { setStarting(false); setListening(true); waitFor(WAIT.start); } };
      rec.onspeechstart = () => { setHearing(true); stopSpeaking(); };
      rec.onresult = (e) => {
        if (!current()) return;
        const done: Segment[] = [];
        let live = "";
        for (let i = 0; i < e.results.length; i++) {
          const res = e.results[i];
          if (res.isFinal) done.push({ alternatives: Array.from({ length: res.length }, (_, j) => res[j].transcript), confidence: res[0].confidence ?? 0 });
          else live += res[0].transcript;
        }
        finals = done;
        setInterim([joinSegments(done).text, live.trim()].filter(Boolean).join(" "));
        waitFor(live.trim() ? WAIT.midSpeech : WAIT.pause);
      };
      rec.onerror = (e) => {
        const map: Record<string, MicError> = {
          "not-allowed": "denied", "service-not-allowed": "denied", "no-speech": "no-speech",
          "audio-capture": "no-mic", network: "network",
        };
        if (e.error !== "aborted") failed = map[e.error] ?? "failed";
      };
      rec.onend = () => {
        window.clearTimeout(silence);
        window.clearTimeout(limit);
        if (!current()) return;
        recRef.current = null;
        setStarting(false);
        setListening(false);
        setHearing(false);
        // Words already recognised are used even if the connection then failed.
        const heard = joinSegments(finals);
        if (heard.text) onFinal(heard);
        else setError(failed ?? "no-speech");
      };
      recRef.current = rec;
      setInterim("");
      setListening(false);
      setStarting(true);
      try {
        rec.start();
      } catch {
        recRef.current = null;
        setStarting(false);
        setError("failed");
      }
    },
    [stopSpeaking],
  );

  return {
    recSupported, ttsSupported, listening, starting, hearing, interim, speaking, error, setError,
    listen, stopListening, speak, stopSpeaking, canSpeak,
  };
}

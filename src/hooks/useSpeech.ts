"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Real voice I/O with the Web Speech API:
 *  - SpeechRecognition (Chrome / Edge / Android Chrome / Safari) for speech-to-text
 *  - speechSynthesis for text-to-speech
 * Every failure is surfaced as a typed error so the UI can explain it and fall back to typing.
 */

export type MicError = "denied" | "unsupported" | "no-speech" | "no-mic" | "network" | "failed" | "insecure";

export interface HeardResult { text: string; alternatives: string[]; confidence: number }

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

/** Split long text into sentences: Chrome silently stops utterances longer than ~15s. */
function chunks(text: string): string[] {
  return text
    .split(/(?<=[.!?।])\s+/)
    .flatMap((s) => (s.length > 220 ? s.split(/(?<=[,;—])\s+/) : [s]))
    .map((s) => s.trim())
    .filter(Boolean);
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
      window.speechSynthesis.cancel();
      recRef.current?.abort();
    };
  }, []);

  const pickVoice = useCallback(
    (lang: string) => {
      const base = lang.split("-")[0];
      return (
        voices.find((v) => v.lang.replace("_", "-") === lang) ??
        voices.find((v) => v.lang.toLowerCase().startsWith(base)) ??
        null
      );
    },
    [voices],
  );

  /** Whether this device can speak the given language (null = unknown yet). */
  const canSpeak = useCallback(
    (lang: string): boolean | null => {
      if (!ttsSupported) return false;
      if (!voices.length) return null;
      return !!pickVoice(lang);
    },
    [ttsSupported, voices, pickVoice],
  );

  const stopSpeaking = useCallback(() => {
    speakToken.current += 1;
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeaking(false);
  }, []);

  const speak = useCallback(
    (text: string, lang: string, opts: { rate?: number } = {}) => {
      if (!ttsSupported || !text) return;
      const synth = window.speechSynthesis;
      synth.cancel();
      const voice = pickVoice(lang);
      // If voices are loaded and none matches (e.g. no Telugu voice installed), don't read Telugu with an English voice.
      if (voices.length && !voice) return;
      const token = ++speakToken.current;
      const parts = chunks(text);
      setSpeaking(true);
      parts.forEach((part, i) => {
        const u = new SpeechSynthesisUtterance(part);
        u.lang = lang;
        if (voice) u.voice = voice;
        u.rate = opts.rate ?? 0.95;
        u.pitch = 1;
        if (i === parts.length - 1) {
          u.onend = () => { if (token === speakToken.current) setSpeaking(false); };
        }
        u.onerror = () => { if (token === speakToken.current) setSpeaking(false); };
        synth.speak(u);
      });
      // Chrome occasionally starts paused after a cancel().
      if (synth.paused) synth.resume();
    },
    [ttsSupported, pickVoice, voices.length],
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
      rec.continuous = false;
      rec.interimResults = true;
      rec.maxAlternatives = 3;
      let delivered = false;
      let failed = false;

      // Events from an attempt that has since been replaced are ignored.
      const current = () => recRef.current === rec;
      rec.onstart = () => { if (current()) { setStarting(false); setListening(true); } };
      rec.onspeechstart = () => { setHearing(true); stopSpeaking(); };
      rec.onresult = (e) => {
        let live = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const res = e.results[i];
          if (res.isFinal && !delivered) {
            delivered = true;
            const alternatives: string[] = [];
            for (let j = 1; j < res.length; j++) alternatives.push(res[j].transcript.trim());
            setInterim(res[0].transcript.trim());
            onFinal({ text: res[0].transcript.trim(), alternatives, confidence: res[0].confidence ?? 0 });
          } else {
            live += res[0].transcript;
          }
        }
        if (!delivered) setInterim(live.trim());
      };
      rec.onerror = (e) => {
        failed = true;
        if (!current()) return;
        const map: Record<string, MicError> = {
          "not-allowed": "denied", "service-not-allowed": "denied", "no-speech": "no-speech",
          "audio-capture": "no-mic", network: "network", aborted: "failed",
        };
        if (e.error !== "aborted") setError(map[e.error] ?? "failed");
      };
      rec.onend = () => {
        if (!current()) return;
        setStarting(false);
        setListening(false);
        setHearing(false);
        if (!delivered && !failed) setError("no-speech");
        recRef.current = null;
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

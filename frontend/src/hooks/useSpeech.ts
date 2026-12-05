import { useCallback, useEffect, useRef, useState } from "react";
import type { Language } from "../api/types";

// Voice input (speech recognition) and read-aloud (speech synthesis) with the
// browser's built-in Web Speech API: nothing to install, and nothing is sent to
// our servers. Chrome and Edge support recognition; most browsers can read aloud.

const SPEECH_LANG: Record<Language, string> = { fr: "fr-FR", en: "en-US", aeb: "ar-TN" };

interface RecognitionResultEvent {
  resultIndex: number;
  results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
}

interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: RecognitionResultEvent) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type RecognitionConstructor = new () => Recognition;

function recognitionClass(): RecognitionConstructor | null {
  const w = window as unknown as { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Dictation: calls onText with each final piece of recognised speech. */
export function useDictation(lang: Language, onText: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const recognition = useRef<Recognition | null>(null);
  const supported = recognitionClass() !== null;

  const stop = useCallback(() => recognition.current?.stop(), []);

  const start = useCallback(() => {
    const Ctor = recognitionClass();
    if (!Ctor) return;
    const r = new Ctor();
    r.lang = SPEECH_LANG[lang];
    r.interimResults = false;
    r.continuous = false;
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) onText(e.results[i][0].transcript.trim());
      }
    };
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    recognition.current = r;
    setListening(true);
    r.start();
  }, [lang, onText]);

  useEffect(() => {
    return () => {
      recognition.current?.stop();
    };
  }, []);

  return { supported, listening, start, stop };
}

/** Plain text for reading aloud: no markdown, no citation tags. */
export function speakableText(markdown: string): string {
  return markdown
    .replace(/\[(S\d+|FARM|WEATHER|IRRIGATION|DISEASE)\]/g, "")
    .replace(/[*_#>`]/g, "")
    .replace(/^\s*[-•]\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Read-aloud of one text at a time. */
export function useReadAloud(lang: Language) {
  const [speaking, setSpeaking] = useState(false);
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;

  const stop = useCallback(() => {
    if (supported) window.speechSynthesis.cancel();
    setSpeaking(false);
  }, [supported]);

  const speak = useCallback((text: string) => {
    if (!supported) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = SPEECH_LANG[lang];
    // Prefer an installed voice for the language (Tunisian Arabic falls back to any Arabic voice).
    const voices = window.speechSynthesis.getVoices();
    utterance.voice = voices.find((v) => v.lang === utterance.lang)
      ?? voices.find((v) => v.lang.startsWith(utterance.lang.slice(0, 2))) ?? null;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }, [lang, supported]);

  useEffect(() => {
    return () => {
      if (supported) window.speechSynthesis.cancel();
    };
  }, [supported]);

  return { supported, speaking, speak, stop };
}

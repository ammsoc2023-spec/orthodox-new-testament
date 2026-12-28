import { useEffect, useRef, useState } from "preact/hooks";
import { describeSpeech, type Messages } from "./i18n";
import { Reader, type Chunk, type Phase } from "./speech";
import type { Lang } from "./types";
import { keepAwake } from "./wakelock";
import { clearSleepFired, setSleepExpireHandler } from "./sleep";
import type { VoicePrefs } from "./speech";

export interface SpeechState {
  phase: Phase;
  message: string;
  chunk: string | null;
}

export function useReader(lang: Lang, ui: Messages, rate: number, voices?: VoicePrefs) {
  const readerRef = useRef<Reader | null>(null);
  const uiRef = useRef(ui);
  const rateRef = useRef(rate);
  uiRef.current = ui;
  rateRef.current = rate;
  const voiceRef = useRef<VoicePrefs>(voices ?? { en: null, mk: null });
  voiceRef.current = voices ?? { en: null, mk: null };
  // Callbacks can run before the next render, so keep the ref in step with the latest saved choice.
  if (voices) voiceRef.current = voices;
  const [speech, setSpeech] = useState<SpeechState>({ phase: "idle", message: "", chunk: null });

  if (!readerRef.current) {
    readerRef.current = new Reader({
      onChunk: (chunk) => setSpeech((state) => ({ ...state, chunk })),
      onPhase: (phase) => setSpeech((state) => ({ ...state, phase })),
      onMessage: (message) => setSpeech((state) => ({ ...state, message })),
      getRate: () => rateRef.current,
      describe: (info) => describeSpeech(info, uiRef.current),
      getVoicePref: (forLang) => voiceRef.current[forLang],
    });
  }

  useEffect(() => {
    keepAwake(speech.phase === "playing" || speech.phase === "loading");
  }, [speech.phase]);

  // Sleep timer ran out: stop reading and let the screen lock go so the phone can sleep.
  // The "fired" flag (shown by the read-aloud bar) stays until reading starts again or the bar closes.
  useEffect(() => {
    setSleepExpireHandler(() => {
      readerRef.current?.stop();
      keepAwake(false);
    });
    return () => setSleepExpireHandler(null);
  }, []);

  useEffect(
    () => () => {
      readerRef.current?.stop();
      keepAwake(false);
    },
    [],
  );

  return {
    speech,
    play(chunks: Chunk[]) {
      const reader = readerRef.current;
      if (!reader) return;
      clearSleepFired();
      if (speech.phase === "paused") reader.resume();
      else if (speech.phase === "idle") void reader.start(chunks, chunks[0]?.lang ?? lang);
    },
    pause() {
      readerRef.current?.pause();
    },
    stop() {
      readerRef.current?.stop();
    },
    /** Start from the beginning, even if something is already playing (used when options change). */
    restart(chunks: Chunk[], speakLang: Lang = lang) {
      clearSleepFired();
      void readerRef.current?.start(chunks, speakLang);
    },
    setVoicePref(voiceLang: Lang, name: string | null) {
      voiceRef.current = { ...voiceRef.current, [voiceLang]: name };
    },
    setRate(n: number) {
      // Update the ref now: the restart below happens before React re-renders with the new setting.
      rateRef.current = n;
      readerRef.current?.setRate(n);
    },
  };
}

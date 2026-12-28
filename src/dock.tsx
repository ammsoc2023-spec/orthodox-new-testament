import { useEffect, useRef, useState } from "preact/hooks";
import { isMaleAustralian, voicesForLang, type VoiceLike } from "./speech";
import type { Lang } from "./types";
import type { Messages } from "./i18n";
import type { ReadLang, ReadScope } from "./speech";
import type { SpeechState } from "./use-reader";
import { readBarMinimized, setReadBarMinimized, subscribeReadBar } from "./readbar";
import {
  SLEEP_PRESETS,
  cancelSleep,
  formatCountdown,
  sleepState,
  startSleep,
  subscribeSleep,
} from "./sleep";

function useVoices(): VoiceLike[] {
  const [voices, setVoices] = useState<VoiceLike[]>(() => {
    try {
      return window.speechSynthesis?.getVoices?.() ?? [];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    const synth = window.speechSynthesis;
    if (!synth) return;
    const update = () => setVoices(synth.getVoices?.() ?? []);
    update();
    synth.addEventListener?.("voiceschanged", update);
    // Some browsers fill the list a moment after load without firing the event.
    const timers = [300, 1200, 3000].map((ms) => window.setTimeout(update, ms));
    return () => {
      synth.removeEventListener?.("voiceschanged", update);
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, []);
  return voices;
}

function voiceLabel(voice: VoiceLike): string {
  const tag = (voice.lang || "").replace("_", "-");
  const base = tag ? `${voice.name} (${tag})` : voice.name;
  return isMaleAustralian(voice) ? `${base} ♂` : base;
}

function VoiceSelect({
  ui,
  lang,
  voices,
  value,
  onChange,
}: {
  ui: Messages;
  lang: Lang;
  voices: VoiceLike[];
  value: string | null;
  onChange: (lang: Lang, name: string | null) => void;
}) {
  const list = voicesForLang(lang, voices);
  const missing = value != null && !list.some((voice) => voice.name === value);
  const label = `${ui.voice} ${lang === "mk" ? "МК" : "EN"}`;
  return (
    <label className="opt opt-voice">
      <span className="opt-label">{label}</span>
      <select
        aria-label={label}
        value={value ?? ""}
        onChange={(event) => {
          const next = (event.target as HTMLSelectElement).value;
          onChange(lang, next ? next : null);
        }}
      >
        <option value="">{ui.voiceAuto}</option>
        {missing ? <option value={value ?? ""}>{value}</option> : null}
        {list.map((voice) => (
          <option key={`${voice.name}|${voice.lang}`} value={voice.name}>
            {voiceLabel(voice)}
          </option>
        ))}
      </select>
    </label>
  );
}

export const RATES = [0.75, 0.9, 1, 1.1, 1.25, 1.5];

/** Round 🔊 button beside the heading, like the other calendar apps. Opens the read-aloud bar and starts reading. */
function SpeakerGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" focusable="false">
      <path d="M3 9.2v5.6h3.6L11.5 19V5L6.6 9.2H3z" fill="currentColor" />
      <path
        d="M14.6 8.6a4.6 4.6 0 0 1 0 6.8M17.2 6a8.2 8.2 0 0 1 0 12"
        fill="none"
        stroke="currentColor"
        stroke-width="1.9"
        stroke-linecap="round"
      />
    </svg>
  );
}

export function SpeakButton({ ui, open, onClick }: { ui: Messages; open: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      className={open ? "speak on" : "speak"}
      aria-label={ui.readAloud}
      title={ui.readAloud}
      aria-expanded={open}
      aria-controls="ttsBar"
      onClick={onClick}
    >
      <SpeakerGlyph />
    </button>
  );
}

/** Subscribes a component to the module-level sleep timer. */
function useSleep() {
  const [, bump] = useState(0);
  useEffect(() => subscribeSleep(() => bump((n) => n + 1)), []);
  return sleepState();
}

function SleepButton({ ui, open, onToggle }: { ui: Messages; open: boolean; onToggle: () => void }) {
  const sleep = useSleep();
  const active = sleep.deadline != null;
  const countdown = formatCountdown(sleep.remaining);
  return (
    <button
      type="button"
      className={active ? "tb sleep-btn on" : "tb sleep-btn"}
      aria-label={active ? ui.sleepTimer + ": " + countdown : ui.sleepTimer}
      title={ui.sleepTimer}
      aria-expanded={open}
      aria-controls="sleepPicker"
      onClick={onToggle}
    >
      <span aria-hidden="true">🌙</span>
      <span aria-hidden="true" className="sleep-text">
        {active ? countdown : ui.sleep}
      </span>
    </button>
  );
}

function SleepPicker({ ui, onDone }: { ui: Messages; onDone: () => void }) {
  const sleep = useSleep();
  const active = sleep.deadline != null;
  const choose = (minutes: number | null) => {
    if (minutes == null) cancelSleep();
    else startSleep(minutes);
    onDone();
  };
  return (
    <div className="sleep-picker" id="sleepPicker" role="group" aria-label={ui.sleepTimer}>
      <span className="opt-label sleep-title">{ui.sleepTimer}</span>
      <div className="sleep-row">
        <button
          type="button"
          className={!active ? "scope-pill sleep-pill on" : "scope-pill sleep-pill"}
          aria-pressed={!active}
          onClick={() => choose(null)}
        >
          {ui.sleepOff}
        </button>
        {SLEEP_PRESETS.map((minutes) => {
          const on = active && sleep.minutes === minutes;
          return (
            <button
              key={minutes}
              type="button"
              className={on ? "scope-pill sleep-pill on" : "scope-pill sleep-pill"}
              aria-pressed={on}
              onClick={() => choose(minutes)}
            >
              {ui.sleepMinutes(minutes)}
            </button>
          );
        })}
      </div>
    </div>
  );
}


/** Subscribes a component to the saved minimized/maximized preference for the read-aloud bar. */
function useMinimized(): boolean {
  const [, bump] = useState(0);
  useEffect(() => subscribeReadBar(() => bump((n) => n + 1)), []);
  return readBarMinimized();
}

function Chevron({ up }: { up: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
      <path
        d={up ? "M5 15l7-7 7 7" : "M5 9l7 7 7-7"}
        fill="none"
        stroke="currentColor"
        stroke-width="2.4"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  );
}

export function Dock({
  speech,
  rate,
  ui,
  open,
  scope,
  readLang,
  showScope,
  onPlay,
  onPause,
  onStop,
  onClose,
  onRate,
  onScope,
  onReadLang,
  voiceEn,
  voiceMk,
  onVoice,
  prev,
  next,
}: {
  speech: SpeechState;
  rate: number;
  ui: Messages;
  open: boolean;
  scope: ReadScope;
  readLang: ReadLang;
  showScope: boolean;
  onPlay: () => void;
  onPause: () => void;
  onStop: () => void;
  onClose: () => void;
  onRate: (n: number) => void;
  onScope: (scope: ReadScope) => void;
  onReadLang: (lang: ReadLang) => void;
  voiceEn: string | null;
  voiceMk: string | null;
  onVoice: (lang: Lang, name: string | null) => void;
  prev?: { href: string; label: string } | null;
  next?: { href: string; label: string } | null;
}) {
  const barRef = useRef<HTMLDivElement>(null);
  const voices = useVoices();
  const sleep = useSleep();
  const [sleepOpen, setSleepOpen] = useState(false);
  const minimized = useMinimized();

  // Keep page content clear of the fixed bar (its height changes with wrapping and font size).
  useEffect(() => {
    const root = document.documentElement;
    const bar = barRef.current;
    if (!open || !bar) {
      root.style.removeProperty("--dock-h");
      return;
    }
    const apply = () => root.style.setProperty("--dock-h", `${Math.ceil(bar.getBoundingClientRect().height)}px`);
    apply();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(apply) : null;
    observer?.observe(bar);
    window.addEventListener("resize", apply);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", apply);
      root.style.removeProperty("--dock-h");
    };
  }, [open]);

  if (!open) return null;

  const phase = speech.phase;
  const active = phase === "playing" || phase === "loading";
  const note = sleep.fired
    ? ui.sleepStopped
    : speech.message || (showScope ? ui.scopeHint[scope] : ui.readHintIntro);
  const rates = RATES.includes(rate) ? RATES : [...RATES, rate].sort((a, b) => a - b);

  return (
    <div
      className={minimized ? "dock dock-min" : "dock"}
      id="ttsBar"
      role="region"
      aria-label={ui.readAloud}
      data-minimized={minimized ? "true" : "false"}
      ref={barRef}
    >
      <div className="dock-inner">
        <div className="tr top">
          <button
            type="button"
            className="tb main"
            aria-label={active ? ui.pause : phase === "paused" ? ui.resume : ui.play}
            title={active ? ui.pause : ui.play}
            onClick={active ? onPause : onPlay}
          >
            <span aria-hidden="true">{active ? "❚❚" : "▶"}</span>
          </button>
          <button
            type="button"
            className="tb"
            aria-label={ui.stop}
            title={ui.stop}
            disabled={phase === "idle"}
            onClick={onStop}
          >
            <span aria-hidden="true">■</span>
          </button>
          <p className="voice-note" aria-live="polite">
            {note}
          </p>
          <SleepButton ui={ui} open={sleepOpen} onToggle={() => setSleepOpen((value) => !value)} />
          <button
            type="button"
            className="tb min-toggle"
            aria-label={minimized ? ui.showSettings : ui.hideSettings}
            title={minimized ? ui.showSettings : ui.hideSettings}
            aria-expanded={!minimized}
            aria-controls="ttsSettings"
            onClick={() => {
              setSleepOpen(false);
              setReadBarMinimized(!minimized);
            }}
          >
            <Chevron up={minimized} />
          </button>
          <button type="button" className="tb" aria-label={ui.closeRead} title={ui.closeRead} onClick={onClose}>
            <span aria-hidden="true">✕</span>
          </button>
        </div>
        {sleepOpen ? <SleepPicker ui={ui} onDone={() => setSleepOpen(false)} /> : null}
        {!minimized ? (
        <div className="tr opts" id="ttsSettings">
          {showScope ? (
            <div className="scope-pills" role="group" aria-label={ui.whatToRead}>
              <span className="opt-label scope-title">{ui.whatToRead}</span>
              <div className="scope-row">
                {(
                  [
                    ["all", ui.scopeAll],
                    ["chapter", ui.scopeChapter],
                    ["scripture", ui.pillScripture],
                    ["commentary", ui.pillCommentary],
                  ] as Array<[ReadScope, string]>
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    className={scope === value ? "scope-pill on" : "scope-pill"}
                    aria-pressed={scope === value}
                    onClick={() => onScope(value)}
                  >
                    {value === "chapter" ? <span aria-hidden="true">🔊 </span> : null}
                    {label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          <label className="opt">
            <span className="opt-label">{ui.readingLanguage}</span>
            <select
              aria-label={ui.readingLanguage}
              value={readLang}
              onChange={(event) => onReadLang((event.target as HTMLSelectElement).value as ReadLang)}
            >
              <option value="en">{ui.langEn}</option>
              <option value="mk">{ui.langMk}</option>
              <option value="both">{ui.langBoth}</option>
            </select>
          </label>
          {readLang !== "mk" ? (
            <VoiceSelect ui={ui} lang="en" voices={voices} value={voiceEn} onChange={onVoice} />
          ) : null}
          {readLang !== "en" ? (
            <VoiceSelect ui={ui} lang="mk" voices={voices} value={voiceMk} onChange={onVoice} />
          ) : null}
          <label className="opt opt-rate">
            <span className="opt-label">{ui.speed}</span>
            <select
              aria-label={ui.rate}
              value={String(rate)}
              onChange={(event) => onRate(Number((event.target as HTMLSelectElement).value))}
            >
              {rates.map((value) => (
                <option key={value} value={String(value)}>
                  {value}×
                </option>
              ))}
            </select>
          </label>
        </div>
        ) : null}
        {!minimized && (prev || next) ? (
          <div className="dock-nav">
            {prev ? (
              <a href={prev.href} aria-label={`${ui.previous}: ${prev.label}`}>
                ‹ {ui.previous}
              </a>
            ) : (
              <span className="nav-off">‹ {ui.previous}</span>
            )}
            {next ? (
              <a href={next.href} aria-label={`${ui.next}: ${next.label}`}>
                {ui.next} ›
              </a>
            ) : (
              <span className="nav-off">{ui.next} ›</span>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}

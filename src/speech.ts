import { blocksFromMarkdown } from "./markdown";
import type { Lang, Section } from "./types";

export interface VoiceLike {
  name: string;
  lang: string;
  localService?: boolean;
  default?: boolean;
}

export type VoiceTier = "macedonian" | "serbian" | "serbian-latin" | "bulgarian" | "cyrillic" | "english";

export type SpeechInfo =
  | { kind: "local"; lang: Lang; tier: VoiceTier; name: string }
  | { kind: "online"; lang: Lang }
  | { kind: "none"; lang: Lang }
  | { kind: "failed" }
  | { kind: "empty" };

export interface Chunk {
  id: string;
  text: string;
  /** Language of this chunk; lets one reading mix English and Macedonian. Defaults to the reading language. */
  lang?: Lang;
}

export type ReadScope = "all" | "scripture" | "commentary" | "chapter";
export type ReadLang = Lang | "both";

const OTHER_CYRILLIC = new Set(["ru", "uk", "be", "kk", "ky", "mn", "tg", "ba", "cv", "os", "tt", "sah", "ce"]);

function normLang(lang: string): string {
  return lang.toLowerCase().replace(/_/g, "-");
}

function rankMacedonian(voice: VoiceLike): number | null {
  const lang = normLang(voice.lang);
  const primary = lang.split("-")[0] ?? "";
  if (primary === "mk") return 0;
  if (primary === "sr" && !lang.includes("latn")) return 1;
  if (primary === "bg") return 2;
  if (OTHER_CYRILLIC.has(primary)) return 3;
  if (primary === "sr") return 4;
  return null;
}

function rankEnglish(voice: VoiceLike): number | null {
  const lang = normLang(voice.lang);
  if (!lang.startsWith("en")) return null;
  if (lang.startsWith("en-au")) return 0;
  if (lang.startsWith("en-gb")) return 1;
  if (lang.startsWith("en-us")) return 2;
  return 3;
}

const NOVELTY =
  /^(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Deranged|Good News|Hysterical|Jester|Organ|Pipe Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox)\b/i;
const LEGACY =
  /^(Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley|Fred|Junior|Kathy|Ralph|Princess|Agnes|Bruce|Vicki|Victoria)\b/i;
const SLAVIC = ["mk", "sr", "bg", "hr", "bs", "sl", "ru", "uk"];

/** Male Australian voices known on iPhone/iPad/Mac (Lee, Gordon, Russell), Android/Chrome and Windows/Edge (William, James, Darren, Duncan, ...). */
const MALE_AU =
  /^(Lee|Gordon|Russell|William|James|Darren|Duncan|Ken|Lachlan|Liam|Robert|Tim|Richard|Thomas|Charlie|Peter|Alex|Sean|Dean|Craig|David|Mark|Paul|Steve|Andrew|Barry|Wayne|Brett|Adam|Mathew|Christian)\b/i;

export function isMaleAustralian(voice: VoiceLike): boolean {
  const l = normLang(voice.lang);
  if (!(l.startsWith("en-au") || /australia/i.test(voice.name ?? ""))) return false;
  const name = voice.name ?? "";
  if (/\bmale\b/i.test(name) && !/\bfemale\b/i.test(name)) return true;
  return MALE_AU.test(name.replace(/^(Microsoft|Google|Apple)\s+/i, ""));
}

function voiceScore(voice: VoiceLike): number {
  const name = `${voice.name ?? ""} ${(voice as { voiceURI?: string }).voiceURI ?? ""}`;
  let score = /premium/i.test(name) ? 300 : /enhanced|neural|natural|network|wavenet/i.test(name) ? 200 : 0;
  if (LEGACY.test(voice.name ?? "") || /eloquence/i.test(name)) score -= 150;
  if (/compact/i.test(name)) score -= 5;
  return score;
}

/** Voices offered in the Voice picker for one reading language, best first. */
export function voicesForLang<T extends VoiceLike>(lang: Lang, voices: T[]): T[] {
  const usable = voices.filter((voice) => !NOVELTY.test(voice.name ?? ""));
  if (lang === "en") {
    const order = (voice: T) => {
      const l = normLang(voice.lang);
      const au = l.startsWith("en-au") || /australia/i.test(voice.name ?? "");
      if (au) return isMaleAustralian(voice) ? 0 : 1;
      return l.startsWith("en-gb") ? 2 : l.startsWith("en-us") ? 3 : 4;
    };
    return usable
      .filter((voice) => normLang(voice.lang).startsWith("en"))
      .sort((a, b) => order(a) - order(b) || voiceScore(b) - voiceScore(a) || a.name.localeCompare(b.name));
  }
  const primary = (voice: T) => normLang(voice.lang).split("-")[0] ?? "";
  const slavic = usable
    .filter((voice) => SLAVIC.includes(primary(voice)))
    .sort(
      (a, b) =>
        SLAVIC.indexOf(primary(a)) - SLAVIC.indexOf(primary(b)) ||
        Number(normLang(a.lang).includes("latn")) - Number(normLang(b.lang).includes("latn")) ||
        voiceScore(b) - voiceScore(a) ||
        a.name.localeCompare(b.name),
    );
  if (slavic.length) return slavic;
  // Fall back to any other Cyrillic voice the automatic choice would accept.
  return usable.filter((voice) => rankMacedonian(voice) != null);
}

export interface VoicePrefs {
  en: string | null;
  mk: string | null;
}

const TIERS: VoiceTier[] = ["macedonian", "serbian", "bulgarian", "cyrillic", "serbian-latin"];

export function pickVoice<T extends VoiceLike>(
  lang: Lang,
  voices: T[],
): { voice: T; tier: VoiceTier } | null {
  const rank = lang === "mk" ? rankMacedonian : rankEnglish;
  let best: { voice: T; rank: number; quality: number } | null = null;
  for (const voice of voices) {
    const score = rank(voice);
    if (score == null) continue;
    const quality = (voice.localService ? 2 : 0) + (voice.default ? 1 : 0);
    if (!best || score < best.rank || (score === best.rank && quality > best.quality)) {
      best = { voice, rank: score, quality };
    }
  }
  if (!best) return null;
  return { voice: best.voice, tier: lang === "en" ? "english" : TIERS[best.rank] };
}

export function splitForSpeech(text: string): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const sentences = clean.split(/(?<=[.!?…])\s+/);
  const out: string[] = [];
  for (const sentence of sentences) {
    if (!sentence) continue;
    if (sentence.length <= 180) out.push(sentence);
    else out.push(...wrapWords(sentence, 180));
  }
  return out;
}

function wrapWords(text: string, max: number): string[] {
  const words = text.split(" ");
  const out: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > max && line) {
      out.push(line);
      line = word;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

function endSentence(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return "";
  return /[.!?:…]$/.test(clean) ? clean : `${clean}.`;
}

export function sectionChunks(
  section: Section,
  lang: Lang,
  scope: ReadScope = "all",
  readLang: ReadLang = lang,
): Chunk[] {
  const chunks: Chunk[] = [];
  const langs: Lang[] = readLang === "both" ? ["en", "mk"] : [readLang];
  for (const L of langs) {
    const head = [endSentence(section.reference[L]), endSentence(section.heading[L])].filter(Boolean).join(" ");
    if (head) chunks.push({ id: `${L}:h`, text: head, lang: L });
    if (scope !== "commentary") {
      for (const verse of section.verses) {
        const text = verse[L].replace(/\s+/g, " ").trim();
        if (text) chunks.push({ id: `${L}:v-${verse.c}-${verse.v}`, text, lang: L });
      }
    }
    if (scope !== "scripture") {
      blocksFromMarkdown(section.commentary[L], []).forEach((block, index) => {
        if (block.kind === "block" && block.speech.trim()) {
          chunks.push({ id: `${L}:c-${index}`, text: block.speech.replace(/\s+/g, " ").trim(), lang: L });
        }
      });
      const think = (section.think?.[L] ?? "").replace(/\s+/g, " ").trim();
      if (think) {
        const label = L === "mk" ? "Размисли." : "Think about it.";
        chunks.push({ id: `${L}:think`, text: `${label} ${think}`, lang: L });
      }
    }
  }
  return chunks;
}

/**
 * Whole chapter: every section of the current chapter in order (heading, verses, commentary, Think about it).
 * Chunk ids are prefixed with the section id so highlighting can follow the reading across sections.
 */
export function chapterChunks(
  sections: Section[],
  chapter: number,
  lang: Lang,
  readLang: ReadLang = lang,
): Chunk[] {
  const inChapter = sections.filter((item) => item.chapter === chapter);
  const langs: Lang[] = readLang === "both" ? ["en", "mk"] : [readLang];
  const chunks: Chunk[] = [];
  for (const L of langs) {
    for (const item of inChapter) {
      for (const chunk of sectionChunks(item, L, "all", L)) {
        chunks.push({ ...chunk, id: `${item.id}|${chunk.id}` });
      }
    }
  }
  return chunks;
}

export function introChunks(book: { intro: Record<Lang, string> }, lang: Lang, readLang: ReadLang = lang): Chunk[] {
  const langs: Lang[] = readLang === "both" ? ["en", "mk"] : [readLang];
  return langs.flatMap((L) => proseChunks("p", L, book.intro[L]).map((chunk) => ({ ...chunk, lang: L })));
}

export function proseChunks(prefix: string, lang: Lang, markdown: string): Chunk[] {
  const chunks: Chunk[] = [];
  blocksFromMarkdown(markdown, []).forEach((block, index) => {
    if (block.kind === "block" && block.speech.trim()) {
      chunks.push({ id: `${lang}:${prefix}-${index}`, text: block.speech.replace(/\s+/g, " ").trim(), lang });
    }
  });
  return chunks;
}

function tierOf(lang: Lang, voice: VoiceLike): VoiceTier {
  if (lang === "en") return "english";
  const rank = rankMacedonian(voice);
  return rank == null ? "cyrillic" : TIERS[rank];
}

export type Phase = "idle" | "loading" | "playing" | "paused";

function clampRate(n: number): number {
  if (!Number.isFinite(n)) return 1;
  return Math.min(1.5, Math.max(0.7, n));
}

export class Reader {
  private gen = 0;
  private chunks: Chunk[] = [];
  private index = 0;
  private parts: string[] = [];
  private part = 0;
  private paused = false;
  private mode: "local" | "online" | null = null;
  private voice: SpeechSynthesisVoice | null = null;
  private lang: Lang = "en";
  /** Language currently being spoken (changes between chunks when reading EN + МК). */
  private current: Lang = "en";
  private onlineOk: boolean | null = null;
  private audio: HTMLAudioElement | null = null;
  private abort: AbortController | null = null;
  private objectUrl: string | null = null;
  /** Utterance currently handed to speechSynthesis (local mode). */
  private utterance: SpeechSynthesisUtterance | null = null;
  /** Rate chosen in the read-aloud bar; set synchronously so a restart never reads a stale value. */
  private rate: number | null = null;
  private restartTimer: ReturnType<typeof setTimeout> | null = null;
  private watchdog: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private host: {
      onChunk: (id: string | null) => void;
      onPhase: (phase: Phase) => void;
      onMessage: (message: string) => void;
      getRate: () => number;
      describe: (info: SpeechInfo) => string;
      getVoicePref?: (lang: Lang) => string | null;
    },
  ) {}

  stop(): void {
    this.halt();
    this.chunks = [];
    this.host.onChunk(null);
    this.host.onPhase("idle");
    this.host.onMessage("");
  }

  pause(): void {
    if (this.mode == null || this.paused) return;
    this.paused = true;
    this.host.onPhase("paused");
    if (this.mode === "local") {
      this.clearRestartTimers();
      this.detachUtterance();
      try {
        window.speechSynthesis?.cancel();
      } catch {
        /* ignore */
      }
    } else {
      this.abort?.abort();
      this.audio?.pause();
    }
  }

  resume(): void {
    if (!this.paused) return;
    this.paused = false;
    if (this.mode === "local") {
      this.host.onPhase("playing");
      this.speakPart();
      return;
    }
    if (this.mode === "online") {
      if (this.audio && !this.audio.ended && this.audio.currentTime > 0) {
        this.host.onPhase("playing");
        void this.audio.play().catch(() => this.fail());
        return;
      }
      void this.playOnline();
    }
  }

  /**
   * Apply a new reading speed. Saved by the caller; here it takes effect on the sound being played:
   * - online audio: playbackRate changes straight away;
   * - device voice: the utterance being spoken keeps the rate it started with (Web Speech API, all browsers),
   *   so while playing it is cancelled and the current sentence is spoken again at the new rate, keeping the
   *   reader's place (same chunk and part). While paused nothing is spoken; resuming uses the new rate.
   */
  setRate(n: number): void {
    this.rate = clampRate(n);
    if (this.audio) this.audio.playbackRate = this.rate;
    if (this.mode !== "local" || this.paused || !this.utterance) return;
    const synth = window.speechSynthesis;
    if (!synth) return;
    // Detach the old utterance first so its late "canceled"/"end" events cannot advance or fail the reading.
    this.detachUtterance();
    this.clearRestartTimers();
    try {
      synth.cancel();
    } catch {
      /* ignore */
    }
    // Speak again inside the tap (keeps iOS user activation). iOS Safari can silently drop a speak()
    // issued right after cancel(), so a short watchdog re-issues it if the new utterance never started.
    this.speakPart(true);
  }

  private currentRate(): number {
    return clampRate(this.rate ?? this.host.getRate());
  }

  private detachUtterance(): void {
    const old = this.utterance;
    this.utterance = null;
    if (!old) return;
    old.onend = null;
    old.onerror = null;
    old.onstart = null;
  }

  private clearRestartTimers(): void {
    if (this.restartTimer != null) clearTimeout(this.restartTimer);
    if (this.watchdog != null) clearTimeout(this.watchdog);
    this.restartTimer = null;
    this.watchdog = null;
  }

  async start(chunks: Chunk[], lang: Lang): Promise<void> {
    this.halt();
    const gen = this.gen;
    this.chunks = chunks;
    this.index = 0;
    this.part = 0;
    this.parts = [];
    this.paused = false;
    this.lang = lang;
    this.current = lang;
    if (chunks.length === 0) {
      this.host.onPhase("idle");
      this.host.onMessage(this.host.describe({ kind: "empty" }));
      return;
    }
    this.host.onPhase("loading");
    await this.advance(gen);
  }

  private chunkLang(): Lang {
    return this.chunks[this.index]?.lang ?? this.lang;
  }

  /** Chooses how to speak the chunk at this.index, switching voice when the chunk language changes. */
  private async advance(gen: number): Promise<void> {
    while (this.index < this.chunks.length && splitForSpeech(this.chunks[this.index].text).length === 0) this.index += 1;
    if (this.index >= this.chunks.length) {
      this.finish();
      return;
    }
    const lang = this.chunkLang();
    this.current = lang;
    const synth = window.speechSynthesis;
    const voices = synth?.getVoices?.() ?? [];
    let picked = synth ? pickVoice(lang, voices) : null;
    const pref = this.host.getVoicePref?.(lang);
    if (synth && pref) {
      const chosen = voicesForLang(lang, voices).find((voice) => voice.name === pref);
      if (chosen) picked = { voice: chosen, tier: picked?.voice === chosen ? picked.tier : tierOf(lang, chosen) };
    }
    if (picked && synth) {
      this.mode = "local";
      this.voice = picked.voice;
      this.host.onMessage(this.host.describe({ kind: "local", lang, tier: picked.tier, name: picked.voice.name }));
      if (!this.prepare()) return;
      if (!this.paused) this.host.onPhase("playing");
      this.speakPart();
      return;
    }
    this.mode = "online";
    this.host.onPhase("loading");
    if (this.onlineOk == null) this.onlineOk = await this.probe();
    if (gen !== this.gen) return;
    if (!this.onlineOk) {
      this.mode = null;
      this.host.onChunk(null);
      this.host.onPhase("idle");
      this.host.onMessage(this.host.describe({ kind: "none", lang }));
      return;
    }
    this.host.onMessage(this.host.describe({ kind: "online", lang }));
    if (!this.prepare()) return;
    await this.playOnline();
  }

  private finish(): void {
    this.mode = null;
    this.host.onChunk(null);
    this.host.onPhase("idle");
  }

  private halt(): void {
    this.gen += 1;
    this.clearRestartTimers();
    this.detachUtterance();
    this.paused = false;
    this.mode = null;
    this.clearAudio();
    try {
      window.speechSynthesis?.cancel();
    } catch {
      /* ignore */
    }
  }

  private prepare(): boolean {
    while (this.index < this.chunks.length) {
      const chunk = this.chunks[this.index];
      if ((chunk.lang ?? this.lang) !== this.current) return false;
      const parts = splitForSpeech(chunk.text);
      if (parts.length) {
        this.parts = parts;
        this.part = 0;
        this.host.onChunk(chunk.id);
        return true;
      }
      this.index += 1;
    }
    return false;
  }

  private speakPart(restart = false): void {
    if (this.paused || this.mode !== "local" || !window.speechSynthesis) return;
    if (this.part >= this.parts.length) {
      this.index += 1;
      if (!this.prepare()) {
        void this.advance(this.gen);
        return;
      }
    }
    const text = this.parts[this.part];
    const gen = this.gen;
    const utterance = new SpeechSynthesisUtterance(text);
    if (this.voice) {
      try {
        utterance.voice = this.voice;
      } catch {
        /* plain test doubles are not branded voices */
      }
      utterance.lang = this.voice.lang || (this.current === "mk" ? "mk-MK" : "en-AU");
    }
    utterance.rate = this.currentRate();
    this.utterance = utterance;
    let settled = false;
    let started = false;
    utterance.onstart = () => {
      started = true;
    };
    const done = (advance: boolean) => {
      if (settled) return;
      settled = true;
      if (this.utterance === utterance) this.utterance = null;
      if (gen !== this.gen || this.paused) return;
      if (!advance) return;
      this.part += 1;
      this.speakPart();
    };
    utterance.onend = () => done(true);
    utterance.onerror = (event) => {
      const err = event.error;
      if (err === "canceled" || err === "interrupted") {
        done(false);
        return;
      }
      done(false);
      if (gen === this.gen) this.fail();
    };
    try {
      window.speechSynthesis.speak(utterance);
      window.speechSynthesis.resume();
    } catch {
      this.fail();
      return;
    }
    if (restart) {
      this.watchdog = setTimeout(() => {
        this.watchdog = null;
        if (settled || started || this.utterance !== utterance) return;
        if (gen !== this.gen || this.paused || this.mode !== "local") return;
        const synth = window.speechSynthesis;
        try {
          if (synth?.speaking || synth?.pending) return;
        } catch {
          /* ignore */
        }
        // The restarted sentence never began: cancel whatever is stuck and speak it once more, slightly later.
        this.detachUtterance();
        settled = true;
        try {
          synth?.cancel();
        } catch {
          /* ignore */
        }
        this.restartTimer = setTimeout(() => {
          this.restartTimer = null;
          if (gen !== this.gen || this.paused || this.mode !== "local") return;
          this.speakPart();
        }, 60);
      }, 350);
    }
  }

  private async probe(): Promise<boolean> {
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}api/tts`);
      if (!response.ok) return false;
      const body = (await response.json()) as { configured?: boolean };
      return Boolean(body.configured);
    } catch {
      return false;
    }
  }

  private async playOnline(): Promise<void> {
    if (this.paused || this.mode !== "online") return;
    if (this.part >= this.parts.length) {
      this.index += 1;
      if (!this.prepare()) {
        await this.advance(this.gen);
        return;
      }
    }
    const gen = this.gen;
    const text = this.parts[this.part];
    this.host.onPhase("loading");
    const controller = new AbortController();
    this.abort = controller;
    let response: Response;
    try {
      response = await fetch(`${import.meta.env.BASE_URL}api/tts`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text, lang: this.current }),
        signal: controller.signal,
      });
    } catch {
      if (gen !== this.gen || this.paused) return;
      this.fail();
      return;
    }
    if (gen !== this.gen || this.paused) return;
    if (!response.ok) {
      this.fail();
      return;
    }
    const blob = await response.blob();
    if (gen !== this.gen || this.paused) return;
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    const url = URL.createObjectURL(blob);
    this.objectUrl = url;
    const audio = new Audio(url);
    audio.preload = "auto";
    audio.playbackRate = clampRate(this.host.getRate());
    this.audio = audio;
    audio.onended = () => {
      if (gen !== this.gen || this.paused) return;
      this.part += 1;
      void this.playOnline();
    };
    audio.onerror = () => {
      if (gen !== this.gen || this.paused) return;
      this.fail();
    };
    try {
      await audio.play();
      if (gen === this.gen && !this.paused) this.host.onPhase("playing");
    } catch {
      if (gen === this.gen && !this.paused) this.fail();
    }
  }

  private fail(): void {
    this.clearAudio();
    this.mode = null;
    this.host.onChunk(null);
    this.host.onPhase("idle");
    this.host.onMessage(this.host.describe({ kind: "failed" }));
  }

  private clearAudio(): void {
    this.abort?.abort();
    this.abort = null;
    if (this.audio) {
      this.audio.onended = null;
      this.audio.onerror = null;
      this.audio.pause();
      this.audio.src = "";
      this.audio = null;
    }
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
  }
}

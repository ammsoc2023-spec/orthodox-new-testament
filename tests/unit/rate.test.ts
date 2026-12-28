import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Reader, type Chunk } from "../../src/speech";

interface Spoken {
  text: string;
  rate: number;
  lang: string;
  voice: string | null;
}

/** Fake speech engine. `dropAfterCancel` mimics iOS Safari silently ignoring a speak() right after cancel(). */
function installSynth(options: { dropAfterCancel?: boolean; endOnCancel?: boolean } = {}) {
  const spoken: Spoken[] = [];
  let current: FakeUtterance | null = null;
  let cancelledAt = -Infinity;
  let dropped = false;
  class FakeUtterance {
    text: string;
    lang = "";
    rate = 1;
    voice: { name: string; lang: string } | null = null;
    onend: (() => void) | null = null;
    onerror: ((event: { error?: string }) => void) | null = null;
    onstart: (() => void) | null = null;
    constructor(text?: string) {
      this.text = text ?? "";
    }
  }
  const synth = {
    speaking: false,
    pending: false,
    getVoices: () => [
      { name: "Karen", lang: "en-AU", localService: true },
      { name: "Daria", lang: "bg-BG", localService: true },
    ],
    speak(u: FakeUtterance) {
      if (options.dropAfterCancel && !dropped && Date.now() - cancelledAt < 20) {
        dropped = true; // swallowed: no start, no end, no error
        return;
      }
      spoken.push({ text: u.text, rate: u.rate, lang: u.lang, voice: u.voice?.name ?? null });
      current = u;
      synth.speaking = true;
      u.onstart?.();
    },
    cancel() {
      cancelledAt = Date.now();
      const u = current;
      current = null;
      synth.speaking = false;
      if (!u) return;
      if (options.endOnCancel) u.onend?.();
      else u.onerror?.({ error: "canceled" });
    },
    pause() {},
    resume() {},
    addEventListener() {},
    removeEventListener() {},
    finish() {
      const u = current;
      current = null;
      synth.speaking = false;
      u?.onend?.();
    },
  };
  Object.defineProperty(globalThis, "SpeechSynthesisUtterance", { configurable: true, value: FakeUtterance });
  Object.defineProperty(globalThis, "speechSynthesis", { configurable: true, value: synth });
  Object.defineProperty(globalThis, "window", { configurable: true, value: globalThis });
  return { spoken, synth };
}

function makeReader(initialRate: number) {
  // Mirrors use-reader: getRate reads a ref that React updates on the next render.
  const ref = { rate: initialRate };
  const phases: string[] = [];
  const reader = new Reader({
    onChunk: () => {},
    onPhase: (phase) => phases.push(phase),
    onMessage: () => {},
    getRate: () => ref.rate,
    describe: () => "",
  });
  return { reader, ref, phases };
}

const en: Chunk[] = [
  { id: "en:a", text: "First sentence here. Second sentence here.", lang: "en" },
  { id: "en:b", text: "Third sentence here.", lang: "en" },
];
const mk: Chunk[] = [{ id: "mk:a", text: "Прва реченица овде. Втора реченица овде.", lang: "mk" }];

describe("reading speed", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("uses the chosen speed for the first sentence", async () => {
    const { spoken } = installSynth();
    const { reader, ref } = makeReader(1.25);
    ref.rate = 1.25;
    await reader.start(en, "en");
    expect(spoken[0]).toMatchObject({ text: "First sentence here.", rate: 1.25 });
  });

  it("restarts the current sentence at the new speed while playing, keeping the place", async () => {
    const { spoken, synth } = installSynth();
    const { reader, phases } = makeReader(1);
    await reader.start(en, "en");
    synth.finish(); // -> second sentence
    expect(spoken.map((s) => s.text)).toEqual(["First sentence here.", "Second sentence here."]);
    reader.setRate(1.5);
    vi.advanceTimersByTime(1000);
    expect(spoken.at(-1)).toMatchObject({ text: "Second sentence here.", rate: 1.5 });
    expect(phases.at(-1)).toBe("playing");
    // Continues with the next sentence, still at the new speed, without repeating or skipping.
    synth.finish();
    expect(spoken.at(-1)).toMatchObject({ text: "Third sentence here.", rate: 1.5 });
    synth.finish();
    expect(phases.at(-1)).toBe("idle");
    expect(spoken.filter((s) => s.text === "Third sentence here.")).toHaveLength(1);
  });

  it("does not depend on the React ref being updated yet (no stale rate)", async () => {
    const { spoken } = installSynth();
    const { reader, ref } = makeReader(1);
    await reader.start(en, "en");
    reader.setRate(0.75); // ref still 1, as before the re-render
    expect(ref.rate).toBe(1);
    vi.advanceTimersByTime(1000);
    expect(spoken.at(-1)?.rate).toBe(0.75);
  });

  it("ignores a late end event from the cancelled sentence", async () => {
    const { spoken, synth } = installSynth({ endOnCancel: true });
    const { reader } = makeReader(1);
    await reader.start(en, "en");
    reader.setRate(1.5);
    vi.advanceTimersByTime(1000);
    expect(spoken.map((s) => s.text)).toEqual(["First sentence here.", "First sentence here."]);
    synth.finish();
    expect(spoken.at(-1)?.text).toBe("Second sentence here.");
  });

  it("recovers when iOS Safari drops the speak() right after cancel()", async () => {
    const { spoken } = installSynth({ dropAfterCancel: true });
    const { reader, phases } = makeReader(1);
    await reader.start(en, "en");
    reader.setRate(1.5);
    vi.advanceTimersByTime(1000);
    expect(spoken.at(-1)).toMatchObject({ text: "First sentence here.", rate: 1.5 });
    expect(phases.at(-1)).toBe("playing");
  });

  it("while paused, changes nothing until resume, which uses the new speed", async () => {
    const { spoken } = installSynth();
    const { reader } = makeReader(1);
    await reader.start(en, "en");
    reader.pause();
    const count = spoken.length;
    reader.setRate(1.5);
    vi.advanceTimersByTime(1000);
    expect(spoken.length).toBe(count);
    reader.resume();
    expect(spoken.at(-1)).toMatchObject({ text: "First sentence here.", rate: 1.5 });
  });

  it("applies the speed to Macedonian sentences too", async () => {
    const { spoken, synth } = installSynth();
    const { reader } = makeReader(1);
    await reader.start(mk, "mk");
    expect(spoken[0]).toMatchObject({ voice: "Daria", rate: 1 });
    reader.setRate(0.9);
    expect(spoken.at(-1)).toMatchObject({ text: "Прва реченица овде.", voice: "Daria", rate: 0.9 });
    synth.finish();
    expect(spoken.at(-1)).toMatchObject({ text: "Втора реченица овде.", rate: 0.9 });
  });

  it("stopping during a pending restart does not start speaking again", async () => {
    const { spoken } = installSynth({ dropAfterCancel: true });
    const { reader } = makeReader(1);
    await reader.start(en, "en");
    reader.setRate(1.5);
    reader.stop();
    const count = spoken.length;
    vi.advanceTimersByTime(2000);
    expect(spoken.length).toBe(count);
  });
});

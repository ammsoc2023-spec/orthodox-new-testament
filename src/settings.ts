import type { Lang, LastPlace, Settings } from "./types";

const KEY = "nt-study-settings";

function systemTheme(): "light" | "dark" {
  if (typeof window === "undefined" || !window.matchMedia) return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function defaultSettings(): Settings {
  return { lang: "en", bilingual: false, theme: systemTheme(), font: 0, rate: 1, last: null, readScope: "all", readLang: null, voiceEn: null, voiceMk: null };
}

function clampFont(value: unknown): 0 | 1 | 2 | 3 {
  const n = Number(value);
  if (n === 1 || n === 2 || n === 3) return n;
  return 0;
}

function readLast(value: unknown): LastPlace | null {
  if (!value || typeof value !== "object") return null;
  const last = value as Partial<LastPlace>;
  if (!last.code || !last.sectionId || !last.heading || !last.reference) return null;
  if (!last.heading.en || !last.heading.mk || !last.reference.en || !last.reference.mk) return null;
  return {
    code: last.code,
    sectionId: last.sectionId,
    heading: { en: last.heading.en, mk: last.heading.mk },
    reference: { en: last.reference.en, mk: last.reference.mk },
  };
}

export function readSettings(): Settings {
  const base = defaultSettings();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<Settings>;
    const lang: Lang = parsed.lang === "mk" ? "mk" : "en";
    const theme = parsed.theme === "dark" || parsed.theme === "light" ? parsed.theme : base.theme;
    const rate = Number(parsed.rate);
    return {
      lang,
      bilingual: Boolean(parsed.bilingual),
      theme,
      font: clampFont(parsed.font),
      rate: Number.isFinite(rate) ? Math.min(1.5, Math.max(0.7, rate)) : 1,
      last: readLast(parsed.last),
      readScope: parsed.readScope === "scripture" || parsed.readScope === "commentary" || parsed.readScope === "chapter"
        ? parsed.readScope
        : "all",
      readLang: parsed.readLang === "en" || parsed.readLang === "mk" || parsed.readLang === "both" ? parsed.readLang : null,
      voiceEn: typeof parsed.voiceEn === "string" && parsed.voiceEn ? parsed.voiceEn : null,
      voiceMk: typeof parsed.voiceMk === "string" && parsed.voiceMk ? parsed.voiceMk : null,
    };
  } catch {
    return base;
  }
}

export function writeSettings(settings: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* private mode */
  }
}

export function applyDocument(settings: Settings): void {
  const root = document.documentElement;
  root.dataset.theme = settings.theme;
  root.dataset.font = String(settings.font);
  root.lang = settings.lang === "mk" ? "mk" : "en";
  const theme = document.querySelector('meta[name="theme-color"]');
  theme?.setAttribute("content", settings.theme === "dark" ? "#16110e" : "#7a1c2a");
}

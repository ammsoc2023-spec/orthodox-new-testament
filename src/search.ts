import MiniSearch from "minisearch";
import { snippet } from "./text";
import type { BookFile, Lang, Section } from "./types";

interface Doc {
  id: string;
  code: string;
  order: number;
  heading_en: string;
  heading_mk: string;
  reference_en: string;
  reference_mk: string;
  verses_en: string;
  verses_mk: string;
  commentary_en: string;
  commentary_mk: string;
}

export interface Hit {
  code: string;
  sectionId: string;
  order: number;
  heading: { en: string; mk: string };
  reference: { en: string; mk: string };
  snippet: string;
}

let cached: { key: string; mini: MiniSearch<Doc> } | null = null;
let yieldToken = 0;

const FIELDS = [
  "heading_en",
  "heading_mk",
  "reference_en",
  "reference_mk",
  "verses_en",
  "verses_mk",
  "commentary_en",
  "commentary_mk",
] as const;

/** Letters and digits we index. Avoids a Unicode-property split over the whole library. */
function isTokenChar(code: number): boolean {
  if (code >= 48 && code <= 57) return true;
  if ((code >= 65 && code <= 90) || (code >= 97 && code <= 122)) return true;
  if (code >= 0x00c0 && code <= 0x024f && code !== 0x00d7 && code !== 0x00f7) return true;
  if (code >= 0x0370 && code <= 0x03ff) return true;
  if (code >= 0x0400 && code <= 0x04ff) return true;
  return false;
}

function tokenize(text: string): string[] {
  const out: string[] = [];
  let start = -1;
  for (let i = 0; i < text.length; i += 1) {
    if (isTokenChar(text.charCodeAt(i))) {
      if (start < 0) start = i;
    } else if (start >= 0) {
      out.push(text.slice(start, i));
      start = -1;
    }
  }
  if (start >= 0) out.push(text.slice(start));
  return out;
}

/** Same folding rules as fold(), without NFD on the plain Cyrillic and ASCII tokens. */
function foldToken(term: string): string | null {
  if (term.length < 2) return null;
  let needsSlow = false;
  for (let i = 0; i < term.length; i += 1) {
    const code = term.charCodeAt(i);
    if (
      code === 0x27 ||
      code === 0x2019 ||
      code === 0x02bc ||
      code === 0x0450 ||
      code === 0x0400 ||
      code === 0x045d ||
      code === 0x040d ||
      (code >= 128 && (code < 0x0400 || code > 0x04ff))
    ) {
      needsSlow = true;
      break;
    }
  }
  if (!needsSlow) return term.toLowerCase();
  let folded = "";
  for (let i = 0; i < term.length; i += 1) {
    const code = term.charCodeAt(i);
    if (code === 0x27 || code === 0x2019 || code === 0x02bc) continue;
    if (code === 0x0450 || code === 0x0400) {
      folded += "е";
      continue;
    }
    if (code === 0x045d || code === 0x040d) {
      folded += "и";
      continue;
    }
    const ch = term[i] ?? "";
    if (code < 128 || (code >= 0x0400 && code <= 0x04ff)) folded += ch.toLowerCase();
    else folded += ch.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  }
  return folded.length >= 2 ? folded : null;
}

function cacheKey(list: BookFile[]): string {
  return list.map((book) => `${book.book.code}:${book.sections.length}`).join("|");
}

function createMini(): MiniSearch<Doc> {
  return new MiniSearch<Doc>({
    fields: [...FIELDS],
    storeFields: ["code", "order", "heading_en", "heading_mk", "reference_en", "reference_mk"],
    tokenize,
    processTerm: (term) => foldToken(term),
  });
}

function documents(list: BookFile[]): Doc[] {
  const docs: Doc[] = [];
  for (const book of list) {
    book.sections.forEach((section, order) => {
      docs.push({
        id: section.id,
        code: book.book.code,
        order,
        heading_en: section.heading.en,
        heading_mk: section.heading.mk,
        reference_en: section.reference.en,
        reference_mk: section.reference.mk,
        verses_en: section.verses.map((verse) => verse.en).join("\n"),
        verses_mk: section.verses.map((verse) => verse.mk).join("\n"),
        commentary_en: section.commentary.en,
        commentary_mk: section.commentary.mk,
      });
    });
  }
  return docs;
}

function indexFor(list: BookFile[]): MiniSearch<Doc> {
  yieldToken += 1;
  const key = cacheKey(list);
  if (cached?.key === key) return cached.mini;
  const mini = createMini();
  mini.addAll(documents(list));
  cached = { key, mini };
  return mini;
}

function fieldText(section: Section, field: "heading" | "verses" | "commentary", lang: Lang): string {
  if (field === "heading") return section.heading[lang];
  if (field === "verses") return section.verses.map((verse) => verse[lang]).join(" ");
  return section.commentary[lang];
}

export function searchText(list: BookFile[], query: string, lang: Lang): Hit[] {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const mini = indexFor(list);
  const results = mini.search(trimmed, {
    prefix: true,
    combineWith: "AND",
    boost: {
      heading_en: 3,
      heading_mk: 3,
      reference_en: 2,
      reference_mk: 2,
      verses_en: 1.5,
      verses_mk: 1.5,
      commentary_en: 1,
      commentary_mk: 1,
    },
  });
  const hits: Hit[] = [];
  for (const result of results.slice(0, 40)) {
    const book = list.find((item) => item.book.code === result.code);
    const section = book?.sections.find((item) => item.id === result.id);
    if (!book || !section) continue;
    const order: Lang[] = lang === "mk" ? ["mk", "en"] : ["en", "mk"];
    let snip = "";
    for (const language of order) {
      for (const field of ["heading", "verses", "commentary"] as const) {
        const found = snippet(fieldText(section, field, language), trimmed);
        if (found) {
          snip = found;
          break;
        }
      }
      if (snip) break;
    }
    hits.push({
      code: book.book.code,
      sectionId: section.id,
      order: result.order,
      heading: section.heading,
      reference: section.reference,
      snippet: snip,
    });
  }
  return hits;
}

/** Build the full-text index off the keystroke path. Later searches reuse it. */
export function warmIndex(list: BookFile[]): void {
  indexFor(list);
}

/** Index in short slices so a fallback on the main thread can still take input. */
export function warmIndexYielding(list: BookFile[]): Promise<void> {
  const key = cacheKey(list);
  if (cached?.key === key) return Promise.resolve();
  const token = ++yieldToken;
  const mini = createMini();
  const docs = documents(list);
  return new Promise((resolve) => {
    let cursor = 0;
    const step = () => {
      if (token !== yieldToken) {
        resolve();
        return;
      }
      const end = Math.min(cursor + 48, docs.length);
      if (cursor < end) mini.addAll(docs.slice(cursor, end));
      cursor = end;
      if (cursor < docs.length) {
        setTimeout(step, 0);
        return;
      }
      if (token === yieldToken) cached = { key, mini };
      resolve();
    };
    setTimeout(step, 0);
  });
}

export function resetSearch(): void {
  cached = null;
}

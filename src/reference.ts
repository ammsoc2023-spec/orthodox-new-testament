import { aliasesFor } from "./aliases";
import { bookToken, fold } from "./text";
import type { BookFile, ManifestBook, Section } from "./types";

export interface ParsedRef {
  code: string;
  chapter?: number;
  verse?: number;
}

function good(n: number): boolean {
  return Number.isInteger(n) && n > 0 && n < 200;
}

export function matchBooks(raw: string, books: ManifestBook[]): ManifestBook[] {
  const token = bookToken(raw);
  if (!token) return [];
  const compact = token.replace(/\s+/g, "");
  const hits: ManifestBook[] = [];
  for (const book of books) {
    for (const alias of aliasesFor(book)) {
      const normalized = bookToken(alias);
      if (normalized === token || normalized.replace(/\s+/g, "") === compact) {
        hits.push(book);
        break;
      }
    }
  }
  return hits.sort((a, b) => a.order - b.order);
}

export function parseReference(raw: string, books: ManifestBook[]): ParsedRef[] {
  const folded = fold(raw).replace(/\s+/g, " ").trim();
  if (!folded) return [];

  const withVerse = folded.match(/^(.*\D)\s+(\d+)\s*([,:.])\s*(\d+)(?:\s*[-–—]\s*\d+)?$/);
  if (withVerse) {
    const chapter = Number(withVerse[2]);
    const verse = Number(withVerse[4]);
    const hits = matchBooks(withVerse[1], books);
    if (hits.length && good(chapter) && good(verse)) {
      return hits.map((book) => ({ code: book.code, chapter, verse }));
    }
  }

  const chapterOnly = folded.match(/^(.*\D)\s+(\d+)(?:\s*[-–—]\s*\d+)?$/);
  if (chapterOnly) {
    const chapter = Number(chapterOnly[2]);
    const hits = matchBooks(chapterOnly[1], books);
    if (hits.length && good(chapter)) {
      return hits.map((book) => ({ code: book.code, chapter }));
    }
  }

  const tight = folded.match(/^(\d?\s*[^\d\s]+)\s*(\d+)(?:\s*([,:.])\s*(\d+))?$/);
  if (tight) {
    const chapter = Number(tight[2]);
    const verse = tight[4] ? Number(tight[4]) : undefined;
    const hits = matchBooks(tight[1], books);
    if (hits.length && good(chapter) && (verse === undefined || good(verse))) {
      return hits.map((book) => ({ code: book.code, chapter, verse }));
    }
  }

  return matchBooks(folded, books).map((book) => ({ code: book.code }));
}

export function sectionFor(book: BookFile, chapter: number, verse?: number): Section | null {
  if (verse == null) {
    return (
      book.sections.find((section) => section.chapter === chapter) ??
      book.sections.find((section) => section.start.c <= chapter && section.end.c >= chapter) ??
      null
    );
  }
  const pos = chapter * 1000 + verse;
  return (
    book.sections.find((section) => {
      const start = section.start.c * 1000 + section.start.v;
      const end = section.end.c * 1000 + section.end.v;
      return pos >= start && pos <= end;
    }) ?? null
  );
}

export function formatCitation(meta: ManifestBook, ref: ParsedRef, lang: "en" | "mk"): string {
  const name = meta.name[lang];
  if (!ref.chapter) return name;
  if (!ref.verse) return `${name} ${ref.chapter}`;
  return lang === "mk" ? `${name} ${ref.chapter},${ref.verse}` : `${name} ${ref.chapter}:${ref.verse}`;
}

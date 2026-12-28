import type { BookFile, Manifest, ManifestBook, Section } from "./types";

let manifestPromise: Promise<ManifestBook[]> | null = null;
const books = new Map<string, Promise<BookFile | null>>();

function sanitize(raw: unknown): BookFile {
  if (!raw || typeof raw !== "object") throw new Error("bad book");
  const data = raw as Partial<BookFile> & { sections?: Array<Section & { sources?: unknown }> };
  if (!data.book || !Array.isArray(data.sections) || !data.intro) throw new Error("bad book");
  return {
    book: data.book,
    intro: data.intro,
    bibliography: data.bibliography ?? { en: [], mk: [] },
    sources: data.sources ?? { bible_en: "", bible_mk: "" },
    sections: data.sections.map((section) => ({
      id: section.id,
      chapter: section.chapter,
      start: section.start,
      end: section.end,
      reference: section.reference,
      heading: section.heading,
      verses: section.verses,
      commentary: section.commentary,
      think: section.think,
    })),
  };
}

export function loadManifest(): Promise<ManifestBook[]> {
  manifestPromise ??= fetch(`${import.meta.env.BASE_URL}data/manifest.json`)
    .then((response) => {
      if (!response.ok) throw new Error("manifest");
      return response.json() as Promise<Manifest>;
    })
    .then((data) => data.books);
  return manifestPromise;
}

export function loadBook(code: string): Promise<BookFile | null> {
  const existing = books.get(code);
  if (existing) return existing;
  const pending = loadManifest()
    .then(async (manifest) => {
      const meta = manifest.find((book) => book.code === code);
      if (!meta?.file) return null;
      const response = await fetch(`${import.meta.env.BASE_URL}data/books/${encodeURIComponent(meta.file)}`);
      if (!response.ok) throw new Error(`missing ${code}`);
      return sanitize(await response.json());
    })
    .catch((error: unknown) => {
      books.delete(code);
      throw error;
    });
  books.set(code, pending);
  return pending;
}

export async function loadAvailableBooks(): Promise<Map<string, BookFile>> {
  const manifest = await loadManifest();
  const entries = await Promise.all(
    manifest.filter((book) => book.file).map(async (book) => [book.code, await loadBook(book.code)] as const),
  );
  const map = new Map<string, BookFile>();
  for (const [code, book] of entries) {
    if (book) map.set(code, book);
  }
  return map;
}

export function resetLibrary(): void {
  manifestPromise = null;
  books.clear();
}

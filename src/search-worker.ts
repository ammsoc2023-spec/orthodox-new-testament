import { searchText, warmIndex } from "./search";
import type { BookFile, Lang } from "./types";

interface IndexMessage {
  type: "index";
}

interface SearchMessage {
  type: "search";
  id: number;
  query: string;
  lang: Lang;
}

const scope = globalThis as unknown as {
  onmessage: ((event: MessageEvent<IndexMessage | SearchMessage>) => void) | null;
  postMessage(message: unknown): void;
};
let books: BookFile[] = [];

scope.onmessage = (event: MessageEvent<IndexMessage | SearchMessage>) => {
  const message = event.data;
  if (message.type === "index") {
    void indexLibrary();
    return;
  }
  scope.postMessage({ type: "hits", id: message.id, hits: searchText(books, message.query, message.lang) });
};

async function indexLibrary(): Promise<void> {
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}data/manifest.json`);
    if (!response.ok) throw new Error("manifest");
    const manifest = (await response.json()) as { books: Array<{ file?: string }> };
    const loaded = await Promise.all(
      manifest.books
        .filter((book) => book.file)
        .map(async (book) => {
          const file = await fetch(`${import.meta.env.BASE_URL}data/books/${encodeURIComponent(book.file ?? "")}`);
          if (!file.ok) return null;
          return (await file.json()) as BookFile;
        }),
    );
    books = loaded.filter((book): book is BookFile => book !== null);
    warmIndex(books);
    scope.postMessage({ type: "ready", count: books.length });
  } catch (error) {
    scope.postMessage({ type: "error", message: error instanceof Error ? error.message : "index" });
  }
}

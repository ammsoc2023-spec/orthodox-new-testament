import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { loadAvailableBooks, loadManifest, resetLibrary } from "./content";
import { ensureIndex } from "./search-index";
import { messagesFor } from "./i18n";
import { getRoute, pageKey, subscribe, type Route } from "./router";
import { applyDocument, readSettings, writeSettings } from "./settings";
import type { ReadLang, ReadScope } from "./speech";
import { readBarOpen, setReadBarOpen, subscribeReadBar } from "./readbar";
import type { BookFile, Lang, ManifestBook, Settings } from "./types";
import {
  BookView,
  BrandMark,
  ChapterView,
  HomeView,
  IntroView,
  SearchView,
  SectionView,
  SoonView,
  useWide,
} from "./views";

function useHashRoute(): Route {
  const [route, setRoute] = useState(getRoute);
  useEffect(() => subscribe(setRoute), []);
  return route;
}

export function App() {
  const route = useHashRoute();
  const wide = useWide();
  const [settings, setSettings] = useState<Settings>(readSettings);
  const [manifest, setManifest] = useState<ManifestBook[] | null>(null);
  const [books, setBooks] = useState<Map<string, BookFile> | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    applyDocument(settings);
    writeSettings(settings);
  }, [settings]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void ensureIndex();
    }, 1);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    let live = true;
    setFailed(false);
    setManifest(null);
    setBooks(null);
    loadManifest()
      .then((data) => {
        if (live) setManifest(data);
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    loadAvailableBooks()
      .then((data) => {
        if (live) setBooks(data);
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
    };
  }, [attempt]);

  useEffect(() => {
    // Old bibliography links open the book page scrolled to the bibliography at the bottom.
    if (route.page === "bibliography" && books) {
      const target = document.getElementById("bibliography");
      if (target) {
        target.scrollIntoView({ block: "start" });
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [pageKey(route), books]);

  useEffect(() => {
    if (route.page !== "section" || !books) return;
    const book = books.get(route.code);
    const section = book?.sections.find((item) => item.id === route.id);
    if (!book || !section) return;
    setSettings((current) => {
      if (current.last?.code === book.book.code && current.last.sectionId === section.id) return current;
      return {
        ...current,
        last: {
          code: book.book.code,
          sectionId: section.id,
          heading: section.heading,
          reference: section.reference,
        },
      };
    });
  }, [route, books]);

  const ui = messagesFor(settings.lang);
  const both = settings.bilingual && wide;
  const back = backHref(route);

  function setLang(lang: Lang) {
    setSettings((current) => ({ ...current, lang }));
  }

  function setRate(rate: number) {
    setSettings((current) => (current.rate === rate ? current : { ...current, rate }));
  }

  function setReadScope(readScope: ReadScope) {
    setSettings((current) => (current.readScope === readScope ? current : { ...current, readScope }));
  }

  function setReadLang(readLang: ReadLang) {
    setSettings((current) => (current.readLang === readLang ? current : { ...current, readLang }));
  }

  const [barOpen, setBarOpen] = useState(readBarOpen);
  useEffect(() => subscribeReadBar(() => setBarOpen(readBarOpen())), []);

  const readPrefs: ReadPrefs = {
    voiceEn: settings.voiceEn,
    voiceMk: settings.voiceMk,
    onVoice: (voiceLang, name) =>
      setSettings((current) =>
        voiceLang === "mk" ? { ...current, voiceMk: name } : { ...current, voiceEn: name },
      ),
    open: barOpen,
    setOpen: setReadBarOpen,
    scope: settings.readScope,
    readLang: settings.readLang ?? settings.lang,
    onScope: setReadScope,
    onReadLang: setReadLang,
  };

  let body: ComponentChildren;
  if (failed && !manifest) {
    body = (
      <>
        <h1 id="page-title">{ui.appTitle}</h1>
        <p className="note">{ui.loadError}</p>
        <button
          type="button"
          className="btn"
          onClick={() => {
            resetLibrary();
            setAttempt((n) => n + 1);
          }}
        >
          {ui.retry}
        </button>
      </>
    );
  } else if (!manifest) {
    body = (
      <>
        <h1 id="page-title">{ui.appTitle}</h1>
        <p className="note">{ui.loading}</p>
      </>
    );
  } else {
    body = renderRoute(route, {
      ui,
      lang: settings.lang,
      both,
      manifest,
      books,
      rate: settings.rate,
      onRate: setRate,
      last: settings.last,
      read: readPrefs,
    });
  }

  return (
    <>
      <a className="skip" href="#content">
        {ui.skip}
      </a>
      <header className="topbar">
        <div className="topbar-row">
          {back ? (
            <a className="back" href={back}>
              {ui.back}
            </a>
          ) : (
            <span className="back-spacer" />
          )}
          <a className="brand" href="#/">
            <BrandMark />
            <span>{ui.appShort}</span>
          </a>
          <a className="search-link" href="#/search">
            {ui.search}
          </a>
        </div>
        <div className="topbar-row tools">
          <div className="segment" role="group" aria-label={ui.language}>
            <button type="button" aria-pressed={settings.lang === "en"} onClick={() => setLang("en")}>
              EN
            </button>
            <button type="button" aria-pressed={settings.lang === "mk"} onClick={() => setLang("mk")}>
              МК
            </button>
          </div>
          {wide ? (
            <button
              type="button"
              className="tool"
              aria-pressed={settings.bilingual}
              onClick={() => setSettings((current) => ({ ...current, bilingual: !current.bilingual }))}
            >
              {ui.sideBySide}
            </button>
          ) : null}
          <button
            type="button"
            className="tool"
            aria-label={ui.smaller}
            disabled={settings.font === 0}
            onClick={() => setSettings((current) => ({ ...current, font: stepFont(current.font, -1) }))}
          >
            A−
          </button>
          <button
            type="button"
            className="tool"
            aria-label={ui.larger}
            disabled={settings.font === 3}
            onClick={() => setSettings((current) => ({ ...current, font: stepFont(current.font, 1) }))}
          >
            A+
          </button>
          <button
            type="button"
            className="tool"
            onClick={() =>
              setSettings((current) => ({ ...current, theme: current.theme === "dark" ? "light" : "dark" }))
            }
          >
            {settings.theme === "dark" ? ui.light : ui.dark}
          </button>
        </div>
      </header>
      <main id="content" className={both ? "shell wide" : "shell"}>
        {body}
      </main>
      <footer className="credits">{ui.credits}</footer>
    </>
  );
}

export interface ReadPrefs {
  scope: ReadScope;
  readLang: ReadLang;
  onScope: (scope: ReadScope) => void;
  onReadLang: (lang: ReadLang) => void;
  voiceEn: string | null;
  voiceMk: string | null;
  onVoice: (lang: Lang, name: string | null) => void;
  open: boolean;
  setOpen: (open: boolean) => void;
}

function stepFont(font: Settings["font"], delta: number): Settings["font"] {
  const next = font + delta;
  if (next <= 0) return 0;
  if (next >= 3) return 3;
  return next as Settings["font"];
}

function backHref(route: Route): string | null {
  switch (route.page) {
    case "home":
      return null;
    case "search":
    case "book":
      return "#/";
    case "intro":
    case "bibliography":
    case "chapter":
      return `#/book/${route.code}`;
    case "section":
      return `#/book/${route.code}`;
  }
}

function renderRoute(
  route: Route,
  ctx: {
    ui: ReturnType<typeof messagesFor>;
    lang: Lang;
    both: boolean;
    manifest: ManifestBook[];
    books: Map<string, BookFile> | null;
    rate: number;
    onRate: (n: number) => void;
    last: Settings["last"];
    read: ReadPrefs;
  },
) {
  if (route.page === "home") {
    return <HomeView ui={ctx.ui} lang={ctx.lang} manifest={ctx.manifest} books={ctx.books} last={ctx.last} />;
  }
  if (route.page === "search") {
    return (
      <SearchView ui={ctx.ui} lang={ctx.lang} manifest={ctx.manifest} books={ctx.books} initialQuery={route.q} />
    );
  }
  const meta = ctx.manifest.find((book) => book.code === route.code);
  if (!meta) {
    return (
      <>
        <h1 id="page-title">{ctx.ui.appTitle}</h1>
        <p className="note">{ctx.ui.unknownBook}</p>
      </>
    );
  }
  if (!meta.file) return <SoonView ui={ctx.ui} meta={meta} lang={ctx.lang} />;
  if (!ctx.books) {
    return (
      <>
        <h1 id="page-title">{meta.name[ctx.lang]}</h1>
        <p className="note">{ctx.ui.loading}</p>
      </>
    );
  }
  const book = ctx.books.get(meta.code);
  if (!book) {
    return (
      <>
        <h1 id="page-title">{meta.name[ctx.lang]}</h1>
        <p className="note">{ctx.ui.loadError}</p>
      </>
    );
  }
  // The old #/book/<ID>/bibliography page now lives at the end of the book page.
  if (route.page === "book" || route.page === "bibliography") {
    return <BookView ui={ctx.ui} lang={ctx.lang} both={ctx.both} meta={meta} book={book} missing={route.page === "book" ? route.missing : undefined} />;
  }
  if (route.page === "intro") {
    return <IntroView ui={ctx.ui} lang={ctx.lang} both={ctx.both} meta={meta} book={book} rate={ctx.rate} onRate={ctx.onRate} read={ctx.read} />;
  }
  if (route.page === "chapter") {
    return <ChapterView ui={ctx.ui} lang={ctx.lang} meta={meta} book={book} chapter={route.chapter} />;
  }
  const section = book.sections.find((item) => item.id === route.id);
  if (!section) {
    return (
      <>
        <h1 id="page-title">{meta.name[ctx.lang]}</h1>
        <p className="note">{ctx.ui.missingSection}</p>
      </>
    );
  }
  return (
    <SectionView
      ui={ctx.ui}
      lang={ctx.lang}
      both={ctx.both}
      book={book}
      section={section}
      q={route.q}
      rate={ctx.rate}
      onRate={ctx.onRate}
      read={ctx.read}
    />
  );
}

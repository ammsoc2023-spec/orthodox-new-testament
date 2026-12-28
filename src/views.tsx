import type { ComponentChildren } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { coverageNote } from "./coverage";
import type { ReadPrefs } from "./app";
import { Dock, SpeakButton } from "./dock";
import { groupLabel, type Messages } from "./i18n";
import { blocksFromMarkdown } from "./markdown";
import { formatCitation, parseReference, sectionFor } from "./reference";
import {
  bookHref,
  chapterHref,
  introHref,
  replaceHash,
  searchHref,
  sectionHref,
} from "./router";
import { searchText, warmIndexYielding, type Hit } from "./search";
import { ensureIndex, queryIndex } from "./search-index";
import { chapterChunks, introChunks, sectionChunks, type ReadLang, type ReadScope } from "./speech";
import { requestChapterAutoplay, setReadBarOpen, takeChapterAutoplay } from "./readbar";
import { highlightPlain, queryTerms } from "./text";
import type { BookFile, Lang, LastPlace, ManifestBook, Section } from "./types";
import { GROUP_ORDER } from "./types";
import { useReader } from "./use-reader";
import { cancelSleep, sleepState } from "./sleep";

export function useWide(): boolean {
  const [wide, setWide] = useState(() => window.matchMedia("(min-width: 900px)").matches);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 900px)");
    const onChange = () => setWide(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  return wide;
}

function Columns({
  lang,
  both,
  render,
}: {
  lang: Lang;
  both: boolean;
  render: (lang: Lang) => ComponentChildren;
}) {
  if (!both) return <div className="reading">{render(lang)}</div>;
  return (
    <div className="reading columns">
      <div lang="en">
        <p className="col-label">English</p>
        {render("en")}
      </div>
      <div lang="mk">
        <p className="col-label">Македонски</p>
        {render("mk")}
      </div>
    </div>
  );
}

export function HomeView({
  ui,
  lang,
  manifest,
  books,
  last,
}: {
  ui: Messages;
  lang: Lang;
  manifest: ManifestBook[];
  books: Map<string, BookFile> | null;
  last: LastPlace | null;
}) {
  return (
    <>
      <header className="hero">
        <Cross />
        <h1 id="page-title">{ui.appTitle}</h1>
        <p className="hero-credit">Developed and published by ZB, Copyright 2026</p>
      </header>
      {last ? (
        <a className="continue-card" href={sectionHref(last.code, last.sectionId)}>
          <span className="kicker">{ui.continue}</span>
          <strong>{last.heading[lang]}</strong>
          <span className="ref">{last.reference[lang]}</span>
        </a>
      ) : null}
      {GROUP_ORDER.map((group) => {
        const items = manifest.filter((book) => book.group === group);
        if (items.length === 0) return null;
        return (
          <section key={group} className="group">
            <h2 className="group-label">{groupLabel(group, ui)}</h2>
            <ul className="book-list">
              {items.map((meta) => {
                const loaded = meta.file && books ? books.get(meta.code) : undefined;
                const partial = loaded ? coverageNote(loaded, meta.chapters, lang) : null;
                const note = !meta.file
                  ? ui.comingSoon
                  : !books
                    ? "…"
                    : (partial ?? (loaded ? ui.chapterCount(meta.chapters) : "…"));
                return (
                  <li key={meta.code}>
                    <a className="book-row" href={bookHref(meta.code)} aria-label={`${meta.name[lang]}. ${note}`}>
                      <span className="name">{meta.name[lang]}</span>
                      <span className={meta.file ? "meta" : "meta soon"}>{note}</span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </>
  );
}

export function SoonView({ ui, meta, lang }: { ui: Messages; meta: ManifestBook; lang: Lang }) {
  return (
    <>
      <p className="kicker">{ui.comingSoon}</p>
      <h1 id="page-title">{meta.name[lang]}</h1>
      <p className="note">{ui.comingSoonDetail}</p>
    </>
  );
}

function ChapterListenButton({ ui, code, book, chapter }: { ui: Messages; code: string; book: BookFile; chapter: number }) {
  const first = book.sections.find((section) => section.chapter === chapter);
  if (!first) return null;
  const label = `${ui.listenChapter} ${chapter}`;
  return (
    <a
      className="chapter-listen"
      href={sectionHref(code, first.id)}
      aria-label={`${ui.readAloud}: ${label}`}
      onClick={() => {
        requestChapterAutoplay();
        setReadBarOpen(true);
      }}
    >
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
        <path d="M3 9.2v5.6h3.6L11.5 19V5L6.6 9.2H3z" fill="currentColor" />
        <path d="M14.6 8.6a4.6 4.6 0 0 1 0 6.8M17.2 6a8.2 8.2 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" />
      </svg>
      <span>{ui.listenChapter}</span>
    </a>
  );
}

export function BookView({
  ui,
  lang,
  meta,
  book,
  both,
  missing,
}: {
  ui: Messages;
  lang: Lang;
  meta: ManifestBook;
  book: BookFile;
  both: boolean;
  missing?: string;
}) {
  const present = new Set(book.sections.map((section) => section.chapter));
  const partial = coverageNote(book, meta.chapters, lang);
  const inactive = present.size < meta.chapters;
  return (
    <>
      <h1 id="page-title">{meta.name[lang]}</h1>
      {partial ? <p className="note">{partial}</p> : null}
      {missing ? <p className="banner">{ui.notLoaded}</p> : null}
      <nav className="book-links">
        <a href={introHref(meta.code)}>{ui.introduction}</a>
      </nav>
      <h2>{ui.chapters}</h2>
      <div className="chapter-grid">
        {Array.from({ length: meta.chapters }, (_, index) => index + 1).map((chapter) =>
          present.has(chapter) ? (
            <a key={chapter} href={chapterHref(meta.code, chapter)}>
              {chapter}
            </a>
          ) : (
            <span key={chapter} className="off">
              {chapter}
            </span>
          ),
        )}
      </div>
      {inactive ? <p className="note">{ui.inactiveChapters}</p> : null}
      <BibliographySection ui={ui} lang={lang} both={both} book={book} />
    </>
  );
}

/** Bibliography shown at the very end of the book page. */
function BibliographySection({
  ui,
  lang,
  both,
  book,
}: {
  ui: Messages;
  lang: Lang;
  both: boolean;
  book: BookFile;
}) {
  return (
    <section id="bibliography" className="book-bibliography" aria-labelledby="bibliography-title">
      <h2 id="bibliography-title">{ui.bibliography}</h2>
      <h3>{ui.bibleText}</h3>
      <ul className="works">
        <li>{book.sources.bible_en}</li>
        <li>{book.sources.bible_mk}</li>
      </ul>
      <Columns
        lang={lang}
        both={both}
        render={(column) => (
          <>
            <h3>{column === "mk" ? "Користени дела" : "Works cited"}</h3>
            <ol className="works">
              {book.bibliography[column].map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ol>
          </>
        )}
      />
    </section>
  );
}

export function ChapterView({
  ui,
  lang,
  meta,
  book,
  chapter,
}: {
  ui: Messages;
  lang: Lang;
  meta: ManifestBook;
  book: BookFile;
  chapter: number;
}) {
  const sections = book.sections.filter((section) => section.chapter === chapter);
  return (
    <>
      <h1 id="page-title">
        {ui.chapter} {chapter}
      </h1>
      <div className="chapter-head-actions">
        <p className="ref">{meta.name[lang]}</p>
        {sections.length ? <ChapterListenButton ui={ui} code={meta.code} book={book} chapter={chapter} /> : null}
      </div>
      {sections.length === 0 ? (
        <p className="note">{ui.notLoaded}</p>
      ) : (
        <ul className="section-list">
          {sections.map((section) => (
            <li key={section.id}>
              <a href={sectionHref(meta.code, section.id)}>
                <span className="ref">{section.reference[lang]}</span>
                <span className="name">{section.heading[lang]}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** Read-aloud state shared by the section and introduction screens. */
function useSpeaker(
  reader: ReturnType<typeof useReader>,
  lang: Lang,
  key: string,
  read: ReadPrefs,
  build: (scope: ReadScope, readLang: ReadLang) => ReturnType<typeof sectionChunks>,
) {
  const open = read.open;
  const setOpen = read.setOpen;
  // Moving to another section (or switching EN/МК) stops the current reading but keeps the bar open
  // until the reader closes it with ✕ or the speaker button.
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current && takeChapterAutoplay()) {
      firstRun.current = false;
      read.onScope("chapter");
      setOpen(true);
      reader.restart(build("chapter", read.readLang), read.readLang === "both" ? "en" : read.readLang);
      return;
    }
    firstRun.current = false;
    reader.stop();
  }, [lang, key]);
  useEffect(() => {
    if (!reader.speech.chunk) return;
    const raw = reader.speech.chunk;
    const bar = raw.indexOf("|");
    const target = bar >= 0 ? raw.slice(bar + 1) : raw;
    document.querySelector(`[data-chunk="${CSS.escape(target)}"]`)?.scrollIntoView({
      block: "center",
      behavior: "smooth",
    });
  }, [reader.speech.chunk]);
  const chunks = () => build(read.scope, read.readLang);
  const startFresh = (scope: ReadScope, readLang: ReadLang) => reader.restart(build(scope, readLang), readLang === "both" ? "en" : readLang);
  return {
    open,
    chunks,
    /** Speaker button: opens the bar and starts (or resumes) reading, like the calendar apps. */
    onSpeak() {
      if (open) {
        reader.stop();
        cancelSleep();
        setOpen(false);
        return;
      }
      setOpen(true);
      if (reader.speech.phase === "idle" || reader.speech.phase === "paused") reader.play(chunks());
    },
    onClose() {
      reader.stop();
      cancelSleep();
      setOpen(false);
    },
    onScope(scope: ReadScope) {
      read.onScope(scope);
      // Tapping a choice starts reading it straight away (always for Whole chapter).
      if (
        scope === "chapter" ||
        reader.speech.phase === "playing" ||
        reader.speech.phase === "loading" ||
        reader.speech.phase === "paused"
      ) {
        startFresh(scope, read.readLang);
      }
    },
    onVoice(voiceLang: Lang, name: string | null) {
      read.onVoice(voiceLang, name);
      reader.setVoicePref(voiceLang, name);
      // Restart with the new voice if it affects what is being read now.
      if (reader.speech.phase === "playing" || reader.speech.phase === "loading" || reader.speech.phase === "paused") startFresh(read.scope, read.readLang);
    },
    onReadLang(readLang: ReadLang) {
      read.onReadLang(readLang);
      if (reader.speech.phase === "playing" || reader.speech.phase === "loading" || reader.speech.phase === "paused") startFresh(read.scope, readLang);
    },
  };
}

function SectionNav({
  ui,
  prev,
  next,
}: {
  ui: Messages;
  prev?: { href: string; label: string } | null;
  next?: { href: string; label: string } | null;
}) {
  if (!prev && !next) return null;
  return (
    <nav className="section-nav" aria-label={`${ui.previous} / ${ui.next}`}>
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
    </nav>
  );
}

export function IntroView({
  ui,
  lang,
  both,
  meta,
  book,
  rate,
  onRate,
  read,
}: {
  ui: Messages;
  lang: Lang;
  both: boolean;
  meta: ManifestBook;
  book: BookFile;
  rate: number;
  onRate: (n: number) => void;
  read: ReadPrefs;
}) {
  const reader = useReader(lang, ui, rate, { en: read.voiceEn, mk: read.voiceMk });
  const speaker = useSpeaker(reader, lang, meta.code, read, (_scope, readLang) => introChunks(book, lang, readLang));
  return (
    <div className={speaker.open ? "with-dock dock-open" : "with-dock"}>
      <div className="title-row">
        <h1 id="page-title">{ui.introduction}</h1>
        <SpeakButton ui={ui} open={speaker.open} onClick={speaker.onSpeak} />
      </div>
      <p className="ref">{meta.name[lang]}</p>
      <Columns
        lang={lang}
        both={both}
        render={(column) => (
          <div className="prose">
            {blocksFromMarkdown(book.intro[column], []).map((block, index) =>
              block.kind === "hr" ? (
                <hr key={index} />
              ) : (
                <div
                  key={index}
                  className={reader.speech.chunk === `${column}:p-${index}` ? "para is-reading" : "para"}
                  data-chunk={`${column}:p-${index}`}
                  dangerouslySetInnerHTML={{ __html: block.html }}
                />
              ),
            )}
          </div>
        )}
      />
      <Dock
        speech={reader.speech}
        rate={rate}
        ui={ui}
        open={speaker.open}
        scope={read.scope}
        readLang={read.readLang}
        showScope={false}
        onPlay={() => reader.play(speaker.chunks())}
        onPause={reader.pause}
        onStop={() => {
          reader.stop();
          // Manual Stop cancels a running sleep timer (an already-shown "stopped" notice stays).
          if (sleepState().deadline != null) cancelSleep();
        }}
        onClose={speaker.onClose}
        onRate={(next) => {
          onRate(next);
          // Apply straight away to whatever is being read (restarts the current sentence at the new speed).
          reader.setRate(next);
        }}
        onScope={speaker.onScope}
        onReadLang={speaker.onReadLang}
        voiceEn={read.voiceEn}
        voiceMk={read.voiceMk}
        onVoice={speaker.onVoice}
      />
    </div>
  );
}

export function SectionView({
  ui,
  lang,
  both,
  book,
  section,
  q,
  rate,
  onRate,
  read,
}: {
  ui: Messages;
  lang: Lang;
  both: boolean;
  book: BookFile;
  section: Section;
  q?: string;
  rate: number;
  onRate: (n: number) => void;
  read: ReadPrefs;
}) {
  const reader = useReader(lang, ui, rate, { en: read.voiceEn, mk: read.voiceMk });
  const current = reader.speech.chunk;
  const playing = (id: string) =>
    current === id || (current != null && current.endsWith(`|${id}`) && current.startsWith(`${section.id}|`));
  const speaker = useSpeaker(reader, lang, section.id, read, (scope, readLang) =>
    scope === "chapter"
      ? chapterChunks(book.sections, section.chapter, lang, readLang)
      : sectionChunks(section, lang, scope, readLang),
  );
  const terms = queryTerms(q ?? "");
  const index = book.sections.findIndex((item) => item.id === section.id);
  const prev = index > 0 ? book.sections[index - 1] : undefined;
  const next = index >= 0 && index < book.sections.length - 1 ? book.sections[index + 1] : undefined;
  const prevLink = prev ? { href: sectionHref(book.book.code, prev.id), label: prev.heading[lang] } : null;
  const nextLink = next ? { href: sectionHref(book.book.code, next.id), label: next.heading[lang] } : null;
  return (
    <div className={speaker.open ? "with-dock dock-open" : "with-dock"}>
      <Columns
        lang={lang}
        both={both}
        render={(column) => {
          const headingTag = !both || column === lang;
          const headId = `${column}:h`;
          return (
            <>
              <p className={playing(headId) ? "ref is-reading" : "ref"} data-chunk={headId}>
                {section.reference[column]}
              </p>
              <div className="title-row">
                {headingTag ? (
                  <h1 id={column === lang ? "page-title" : undefined}>{section.heading[column]}</h1>
                ) : (
                  <h2 className="page-title">{section.heading[column]}</h2>
                )}
                {column === lang ? <SpeakButton ui={ui} open={speaker.open} onClick={speaker.onSpeak} /> : null}
              </div>
              <div className="verses">
                {section.verses.map((verse) => {
                  const id = `${column}:v-${verse.c}-${verse.v}`;
                  return (
                    <p key={id} className={playing(id) ? "verse is-reading" : "verse"} data-chunk={id}>
                      <sup className="verse-num">{verse.v}</sup>
                      <span dangerouslySetInnerHTML={{ __html: highlightPlain(verse[column], terms) }} />
                    </p>
                  );
                })}
              </div>
              <div className="commentary">
                {blocksFromMarkdown(section.commentary[column], terms).map((block, blockIndex) =>
                  block.kind === "hr" ? (
                    <hr key={blockIndex} />
                  ) : (
                    <div
                      key={blockIndex}
                      className={playing(`${column}:c-${blockIndex}`) ? "para is-reading" : "para"}
                      data-chunk={`${column}:c-${blockIndex}`}
                      dangerouslySetInnerHTML={{ __html: block.html }}
                    />
                  ),
                )}
              </div>
              <aside
                className={playing(`${column}:think`) ? "think is-reading" : "think"}
                data-chunk={`${column}:think`}
              >
                <p className="kicker">{column === "mk" ? "Размисли" : "Think about it"}</p>
                <p>{section.think[column]}</p>
              </aside>
            </>
          );
        }}
      />
      <SectionNav ui={ui} prev={prevLink} next={nextLink} />
      <Dock
        speech={reader.speech}
        rate={rate}
        ui={ui}
        open={speaker.open}
        scope={read.scope}
        readLang={read.readLang}
        showScope
        onPlay={() => reader.play(speaker.chunks())}
        onPause={reader.pause}
        onStop={() => {
          reader.stop();
          // Manual Stop cancels a running sleep timer (an already-shown "stopped" notice stays).
          if (sleepState().deadline != null) cancelSleep();
        }}
        onClose={speaker.onClose}
        onRate={(next) => {
          onRate(next);
          // Apply straight away to whatever is being read (restarts the current sentence at the new speed).
          reader.setRate(next);
        }}
        onScope={speaker.onScope}
        onReadLang={speaker.onReadLang}
        voiceEn={read.voiceEn}
        voiceMk={read.voiceMk}
        onVoice={speaker.onVoice}
        prev={prevLink}
        next={nextLink}
      />
    </div>
  );
}

export function SearchView({
  ui,
  lang,
  manifest,
  books,
  initialQuery,
}: {
  ui: Messages;
  lang: Lang;
  manifest: ManifestBook[];
  books: Map<string, BookFile> | null;
  initialQuery: string;
}) {
  const [draft, setDraft] = useState(initialQuery);
  const [ready, setReady] = useState<"no" | "worker" | "local">("no");
  const [hits, setHits] = useState<Hit[]>([]);
  const list = useMemo(() => (books ? [...books.values()] : []), [books]);
  const jumps = useMemo(() => (books ? referenceJumps(draft, manifest, books, lang) : []), [draft, manifest, books, lang]);
  const hasChapter = useMemo(() => parseReference(draft, manifest).some((ref) => ref.chapter), [draft, manifest]);
  useEffect(() => {
    let alive = true;
    void ensureIndex().then(async (ok) => {
      if (!alive) return;
      if (ok) {
        setReady("worker");
        return;
      }
      if (list.length === 0) return;
      await warmIndexYielding(list);
      if (alive) setReady("local");
    });
    return () => {
      alive = false;
    };
  }, [list]);
  useEffect(() => {
    const text = draft.trim();
    if (ready === "no" || hasChapter || text.length < 2) {
      setHits([]);
      return;
    }
    let alive = true;
    const handle = window.setTimeout(() => {
      if (ready === "worker") {
        void queryIndex(text, lang).then((next) => {
          if (alive) setHits(next);
        });
        return;
      }
      if (alive) setHits(searchText(list, text, lang));
    }, 40);
    return () => {
      alive = false;
      window.clearTimeout(handle);
    };
  }, [ready, hasChapter, draft, lang, list]);
  const grouped = useMemo(() => groupHits(hits, manifest, lang), [hits, manifest, lang]);
  return (
    <>
      <h1 id="page-title">{ui.search}</h1>
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
        }}
      >
        <label className="visually-hidden" htmlFor="q">
          {ui.search}
        </label>
        <input
          id="q"
          className="search-input"
          value={draft}
          placeholder={ui.searchPlaceholder}
          enterKeyHint="search"
          autoFocus
          onInput={(event) => {
            const value = (event.target as HTMLInputElement).value;
            setDraft(value);
            replaceHash(searchHref(value));
          }}
        />
      </form>
      {!books || (draft.trim() && !hasChapter && ready === "no") ? <p className="note">{ui.preparing}</p> : null}
      {books && draft.trim() === "" ? <p className="note">{ui.searchHint}</p> : null}
      {jumps.length > 0 ? (
        <section>
          <h2>{ui.jumpTitle}</h2>
          <ul className="section-list">
            {jumps.map((jump) => (
              <li key={jump.href + jump.title}>
                <a href={jump.href}>
                  {jump.detail ? <span className="ref">{jump.detail}</span> : null}
                  <span className="name">{jump.title}</span>
                  {jump.note === "soon" ? <span className="soon">{ui.comingSoon}</span> : null}
                  {jump.note === "missing" ? <span className="soon">{ui.notLoaded}</span> : null}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {ready !== "no" && books && draft.trim() && jumps.length === 0 && hits.length === 0 ? (
        <p className="note">{ui.noResults}</p>
      ) : null}
      {grouped.map((group) => (
        <section key={group.code}>
          <h2>{group.name}</h2>
          <ul className="section-list">
            {group.items.map((hit) => (
              <li key={hit.sectionId}>
                <a href={sectionHref(hit.code, hit.sectionId, draft.trim())}>
                  <span className="ref">{hit.reference[lang]}</span>
                  <span className="name">{hit.heading[lang]}</span>
                  {hit.snippet ? <span className="snippet" dangerouslySetInnerHTML={{ __html: hit.snippet }} /> : null}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

interface Jump {
  href: string;
  title: string;
  detail?: string;
  note: "section" | "book" | "soon" | "missing";
}

function referenceJumps(query: string, manifest: ManifestBook[], books: Map<string, BookFile>, lang: Lang): Jump[] {
  return parseReference(query, manifest).map((ref) => {
    const meta = manifest.find((book) => book.code === ref.code);
    if (!meta) return { href: bookHref(ref.code), title: ref.code, note: "missing" as const };
    const label = formatCitation(meta, ref, lang);
    if (!meta.file) return { href: bookHref(ref.code), title: label, note: "soon" as const };
    const book = books.get(ref.code);
    if (!book) return { href: bookHref(ref.code), title: label, note: "soon" as const };
    if (!ref.chapter) return { href: bookHref(ref.code), title: meta.name[lang], note: "book" as const };
    const section = sectionFor(book, ref.chapter, ref.verse);
    if (!section) {
      const missing = `${ref.chapter}${ref.verse ? `:${ref.verse}` : ""}`;
      return { href: `${bookHref(ref.code)}?missing=${encodeURIComponent(missing)}`, title: label, note: "missing" as const };
    }
    return {
      href: sectionHref(ref.code, section.id),
      title: section.heading[lang],
      detail: section.reference[lang],
      note: "section" as const,
    };
  });
}

function groupHits(hits: Hit[], manifest: ManifestBook[], lang: Lang): Array<{ code: string; name: string; items: Hit[] }> {
  const groups: Array<{ code: string; name: string; items: Hit[] }> = [];
  for (const hit of hits) {
    let group = groups.find((item) => item.code === hit.code);
    if (!group) {
      const meta = manifest.find((book) => book.code === hit.code);
      group = { code: hit.code, name: meta?.name[lang] ?? hit.code, items: [] };
      groups.push(group);
    }
    group.items.push(hit);
  }
  return groups;
}

function Cross() {
  return (
    <svg className="cross" width="28" height="28" viewBox="0 0 64 64" aria-hidden="true">
      <rect x="30" y="4" width="4" height="56" fill="currentColor" />
      <rect x="22" y="14" width="20" height="3.5" fill="currentColor" />
      <rect x="12" y="24" width="40" height="4.5" fill="currentColor" />
      <rect x="18" y="44" width="28" height="3.5" transform="rotate(-18 32 45.5)" fill="currentColor" />
    </svg>
  );
}

export function BrandMark() {
  return <Cross />;
}

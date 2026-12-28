import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { coverageNote } from "../../src/coverage";
import { blocksFromMarkdown } from "../../src/markdown";
import { formatCitation, parseReference, sectionFor } from "../../src/reference";
import { searchText, warmIndex } from "../../src/search";
import { pickVoice, splitForSpeech } from "../../src/speech";
import { fold } from "../../src/text";
import type { BookFile, ManifestBook } from "../../src/types";
import { escapeXml, GET, POST, sameSite } from "../../api/tts.js";

const manifest = JSON.parse(readFileSync("data/manifest.json", "utf8")).books as ManifestBook[];
const library = readdirSync("data/books")
  .filter((name) => name.endsWith(".json"))
  .map((name) => JSON.parse(readFileSync(`data/books/${name}`, "utf8")) as BookFile);
const mat = library.find((book) => book.book.code === "MAT")!;
const act = library.find((book) => book.book.code === "ACT")!;
const jhn = library.find((book) => book.book.code === "JHN")!;
const rom = library.find((book) => book.book.code === "ROM")!;
const rev = library.find((book) => book.book.code === "REV")!;

describe("folding", () => {
  it("folds grave vowels and keeps Macedonian letters", () => {
    expect(fold("сѐ уште")).toBe(fold("се уште"));
    expect(fold("ѝ")).toBe("и");
    expect(fold("Ќ")).toBe("ќ");
    expect(fold("ѓѕјљњџ")).toBe("ѓѕјљњџ");
  });
});

describe("the whole New Testament", () => {
  it("includes every book, with Matthew complete and the Beatitudes intact", () => {
    expect(library).toHaveLength(27);
    expect(manifest.filter((book) => book.file)).toHaveLength(27);
    expect(new Set(mat.sections.map((section) => section.chapter))).toEqual(new Set(Array.from({ length: 28 }, (_, i) => i + 1)));
    expect(coverageNote(mat, 28, "en")).toBeNull();
    expect(coverageNote(act, 28, "mk")).toBeNull();
    const beatitudes = mat.sections.find((section) => section.id === "MAT-5-1");
    expect(beatitudes?.verses[0].en).toBe(
      "Seeing the multitudes, he went up onto the mountain. When he had sat down, his disciples came to him.",
    );
    expect(beatitudes?.verses[0].mk.startsWith("Кога го виде народот")).toBe(true);
    expect(library.every((book) => book.sections.every((section) => !("sources" in section)))).toBe(true);
  });
});

describe("references", () => {
  it("parses English, Macedonian, tight, and roman forms", () => {
    expect(parseReference("John 3:16", manifest)).toEqual([{ code: "JHN", chapter: 3, verse: 16 }]);
    expect(parseReference("Јован 3,16", manifest)).toEqual([{ code: "JHN", chapter: 3, verse: 16 }]);
    expect(parseReference("Mt 5", manifest)).toEqual([{ code: "MAT", chapter: 5 }]);
    expect(parseReference("mt5", manifest)).toEqual([{ code: "MAT", chapter: 5 }]);
    expect(parseReference("Дела 1,8", manifest)).toEqual([{ code: "ACT", chapter: 1, verse: 8 }]);
    expect(parseReference("1 Петар 2,4", manifest)).toEqual([{ code: "1PE", chapter: 2, verse: 4 }]);
    expect(parseReference("III John 1", manifest).map((ref) => ref.code)).toEqual(["3JN"]);
    expect(parseReference("Peter 1", manifest).map((ref) => ref.code)).toEqual(["1PE", "2PE"]);
    expect(parseReference("Rev 21:4", manifest)).toEqual([{ code: "REV", chapter: 21, verse: 4 }]);
    expect(parseReference("Rom 8:28", manifest)).toEqual([{ code: "ROM", chapter: 8, verse: 28 }]);
    const john = manifest.find((book) => book.code === "JHN");
    expect(john?.file).toBe("JHN.json");
    expect(formatCitation(john!, { code: "JHN", chapter: 3, verse: 16 }, "en")).toBe("John 3:16");
    expect(formatCitation(john!, { code: "JHN", chapter: 3, verse: 16 }, "mk")).toBe("Јован 3,16");
    expect(sectionFor(act, 1, 8)?.id).toBe("ACT-1-6");
    expect(sectionFor(mat, 5)?.id).toBe("MAT-5-1");
    expect(sectionFor(mat, 1)?.chapter).toBe(1);
    expect(sectionFor(jhn, 3, 16)?.id).toBe("JHN-3-1");
    expect(sectionFor(rom, 8, 28)?.id).toBe("ROM-8-18");
    expect(sectionFor(rev, 21, 4)?.id).toBe("REV-21-1");
  });
});

describe("markdown", () => {
  it("escapes html, keeps bold, and leaves a hashtag in the paragraph", () => {
    const blocks = blocksFromMarkdown("Hello <script>alert(1)</script>\n\n**Lead.** a *word*\n\n#blessed stays", []);
    expect(blocks[0]).toMatchObject({ kind: "block" });
    if (blocks[0].kind === "block") expect(blocks[0].html).toContain("&lt;script&gt;");
    if (blocks[1].kind === "block") {
      expect(blocks[1].html).toContain("<strong>Lead.</strong>");
      expect(blocks[1].html).toContain("<em>word</em>");
      expect(blocks[1].speech).toBe("Lead. a word");
    }
    if (blocks[2].kind === "block") expect(blocks[2].html.startsWith("<p>")).toBe(true);
  });
});

describe("search", () => {
  it("matches grave accents in Macedonian", () => {
    const hits = searchText([act, mat], "се уште", "mk");
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.some((hit) => hit.code === "ACT")).toBe(true);
  });

  it("indexes all 27 books once, then answers quickly", () => {
    const started = performance.now();
    warmIndex(library);
    const indexed = performance.now() - started;
    const queried = performance.now();
    const mk = searchText(library, "се уште", "mk");
    const en = searchText(library, "only begotten Son", "en");
    const query = performance.now() - queried;
    expect(mk.some((hit) => hit.snippet.includes("уште") || hit.snippet.includes("сѐ"))).toBe(true);
    expect(en.some((hit) => hit.code === "JHN")).toBe(true);
    expect(indexed).toBeLessThan(1800);
    expect(query).toBeLessThan(80);
  });
});

describe("voices", () => {
  it("prefers Macedonian, then Cyrillic, and never English for Macedonian", () => {
    const voices = [
      { name: "Karen", lang: "en-AU", localService: true },
      { name: "Milena", lang: "sr-RS", localService: true },
      { name: "Google English", lang: "en-US", localService: false },
    ];
    expect(pickVoice("mk", voices)?.voice.name).toBe("Milena");
    expect(pickVoice("mk", voices)?.tier).toBe("serbian");
    expect(pickVoice("en", voices)?.voice.name).toBe("Karen");
    expect(pickVoice("mk", [{ name: "Only English", lang: "en-US" }])).toBeNull();
    const localMk = [
      { name: "Remote", lang: "mk-MK", localService: false },
      { name: "Local", lang: "mk-MK", localService: true },
    ];
    expect(pickVoice("mk", localMk)?.voice.name).toBe("Local");
  });

  it("splits long speech into short parts", () => {
    const parts = splitForSpeech("Една реченица. " + "збор ".repeat(80));
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.every((part) => part.length <= 180)).toBe(true);
  });
});

describe("tts gate", () => {
  it("rejects cross-site calls and reports when speech is not configured", async () => {
    expect(escapeXml(`<&>"'`)).toBe("&lt;&amp;&gt;&quot;&apos;");
    expect(sameSite(new Request("http://local/api/tts"))).toBe(false);
    expect(sameSite(new Request("http://local/api/tts", { headers: { "sec-fetch-site": "cross-site" } }))).toBe(false);
    expect(sameSite(new Request("http://local/api/tts", { headers: { origin: "http://local" } }))).toBe(true);
    const denied = await POST(
      new Request("http://local/api/tts", {
        method: "POST",
        headers: { "content-type": "application/json", "sec-fetch-site": "cross-site" },
        body: JSON.stringify({ text: "Hello", lang: "en" }),
      }),
    );
    expect(denied.status).toBe(403);
    const missing = await POST(
      new Request("http://local/api/tts", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "http://local" },
        body: JSON.stringify({ text: "Hello", lang: "en" }),
      }),
    );
    expect(missing.status).toBe(503);
    const status = await GET(new Request("http://local/api/tts", { headers: { origin: "http://local" } }));
    expect(await status.json()).toMatchObject({ configured: false, voice: "mk-MK-MarijaNeural" });
  });
});

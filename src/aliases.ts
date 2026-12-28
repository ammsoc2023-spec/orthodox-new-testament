import type { ManifestBook } from "./types";

/** Abbreviations and Latin transliterations that are not the book's display name. */
const EXTRA: Record<string, string[]> = {
  MAT: ["mt", "matt", "матеј", "мат", "мт", "matej"],
  MRK: ["mk", "mr", "марк", "мк", "marko"],
  LUK: ["lk", "лу", "лк", "luka"],
  JHN: ["jn", "joh", "jo", "јн", "jovan"],
  ACT: ["acts", "дела", "dela", "dejanija"],
  ROM: ["ro", "рим", "римјани", "rim"],
  "1CO": ["1 cor", "1co", "1 кор", "1 кор.", "i cor", "1 kor", "1 korintjani"],
  "2CO": ["2 cor", "2co", "2 кор", "ii cor", "2 kor"],
  GAL: ["ga", "гал", "gal"],
  EPH: ["eph", "еф", "ef"],
  PHP: ["phil", "php", "фил", "fil", "filipjani"],
  COL: ["col", "кол", "kol"],
  "1TH": ["1 thess", "1 th", "1thess", "1 сол", "1 sol"],
  "2TH": ["2 thess", "2 th", "2thess", "2 сол", "2 sol"],
  "1TI": ["1 tim", "1ti", "1 тим", "1 timotey"],
  "2TI": ["2 tim", "2ti", "2 тим"],
  TIT: ["tit", "тит"],
  PHM: ["phlm", "philem", "phm", "флм", "filimon"],
  HEB: ["heb", "евр", "евреи", "evr"],
  JAS: ["jas", "jam", "јак", "jak", "jakov"],
  "1PE": ["1 pet", "1pe", "1 пет", "1 petar"],
  "2PE": ["2 pet", "2pe", "2 пет", "2 petar"],
  "1JN": ["1 jn", "1jn", "1 јн", "1 jovan"],
  "2JN": ["2 jn", "2jn", "2 јн", "2 jovan"],
  "3JN": ["3 jn", "3jn", "3 јн", "3 jovan"],
  JUD: ["jude", "јуд", "juda"],
  REV: ["rev", "rv", "отк", "откр", "apocalypse", "апокалипса", "otkrovenie"],
};

/** Bare names that belong to more than one numbered book. */
const SHARED: Array<{ alias: string; codes: string[] }> = [
  { alias: "corinthians", codes: ["1CO", "2CO"] },
  { alias: "cor", codes: ["1CO", "2CO"] },
  { alias: "коринќаните", codes: ["1CO", "2CO"] },
  { alias: "коринтјаните", codes: ["1CO", "2CO"] },
  { alias: "thessalonians", codes: ["1TH", "2TH"] },
  { alias: "thess", codes: ["1TH", "2TH"] },
  { alias: "солуњаните", codes: ["1TH", "2TH"] },
  { alias: "солунјаните", codes: ["1TH", "2TH"] },
  { alias: "timothy", codes: ["1TI", "2TI"] },
  { alias: "tim", codes: ["1TI", "2TI"] },
  { alias: "тимотеј", codes: ["1TI", "2TI"] },
  { alias: "peter", codes: ["1PE", "2PE"] },
  { alias: "петар", codes: ["1PE", "2PE"] },
];

export function aliasesFor(book: ManifestBook): string[] {
  const shared = SHARED.filter((item) => item.codes.includes(book.code)).map((item) => item.alias);
  return [book.code, book.name.en, book.name.mk, ...(EXTRA[book.code] ?? []), ...shared];
}

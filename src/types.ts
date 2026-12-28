import type { ReadLang, ReadScope } from "./speech";

export type Lang = "en" | "mk";

export type Group = "gospels" | "acts" | "pauline" | "general" | "revelation";

export const GROUP_ORDER: Group[] = ["gospels", "acts", "pauline", "general", "revelation"];

export interface Bilingual {
  en: string;
  mk: string;
}

export interface ManifestBook {
  code: string;
  order: number;
  group: Group;
  chapters: number;
  name: Bilingual;
  file?: string;
}

export interface Manifest {
  books: ManifestBook[];
}

export interface Verse {
  c: number;
  v: number;
  en: string;
  mk: string;
}

export interface Section {
  id: string;
  chapter: number;
  start: { c: number; v: number };
  end: { c: number; v: number };
  reference: Bilingual;
  heading: Bilingual;
  verses: Verse[];
  commentary: Bilingual;
  think: Bilingual;
}

export interface BookFile {
  book: {
    code: string;
    order: number;
    name: Bilingual;
    chapters: number;
  };
  intro: Bilingual;
  sections: Section[];
  bibliography: { en: string[]; mk: string[] };
  sources: {
    bible_en: string;
    bible_mk: string;
  };
}

export interface LastPlace {
  code: string;
  sectionId: string;
  heading: Bilingual;
  reference: Bilingual;
}

export interface Settings {
  lang: Lang;
  bilingual: boolean;
  theme: "light" | "dark";
  font: 0 | 1 | 2 | 3;
  rate: number;
  last: LastPlace | null;
  /** Read-aloud "What to read" choice. */
  readScope: ReadScope;
  /** Read-aloud language; null means follow the app language. */
  readLang: ReadLang | null;
  /** Chosen read-aloud voice name per language; null = Auto. */
  voiceEn: string | null;
  voiceMk: string | null;
}

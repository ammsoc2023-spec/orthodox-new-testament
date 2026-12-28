import type { SpeechInfo } from "./speech";
import type { Group, Lang } from "./types";

export interface Messages {
  appTitle: string;
  appShort: string;
  continue: string;
  comingSoon: string;
  comingSoonDetail: string;
  introduction: string;
  bibliography: string;
  chapters: string;
  chapter: string;
  think: string;
  search: string;
  searchPlaceholder: string;
  searchHint: string;
  noResults: string;
  preparing: string;
  previous: string;
  next: string;
  back: string;
  home: string;
  readAloud: string;
  resume: string;
  closeRead: string;
  sleep: string;
  sleepTimer: string;
  sleepOff: string;
  sleepMinutes: (n: number) => string;
  sleepStopped: string;
  hideSettings: string;
  showSettings: string;
  whatToRead: string;
  scopeAll: string;
  scopeScripture: string;
  scopeCommentary: string;
  scopeChapter: string;
  pillScripture: string;
  pillCommentary: string;
  listenChapter: string;
  scopeHint: { all: string; scripture: string; commentary: string; chapter: string };
  readHintIntro: string;
  readingLanguage: string;
  langEn: string;
  langMk: string;
  langBoth: string;
  speed: string;
  listen: string;
  voice: string;
  voiceAuto: string;
  noVoices: string;
  play: string;
  pause: string;
  stop: string;
  rate: string;
  readHint: string;
  smaller: string;
  larger: string;
  dark: string;
  light: string;
  sideBySide: string;
  language: string;
  gospels: string;
  acts: string;
  pauline: string;
  general: string;
  revelation: string;
  notLoaded: string;
  inactiveChapters: string;
  loading: string;
  loadError: string;
  retry: string;
  unknownBook: string;
  missingSection: string;
  bibleText: string;
  worksCited: string;
  credits: string;
  nothingToRead: string;
  voiceFailed: string;
  voiceNoneMk: string;
  voiceNoneEn: string;
  voiceOnlineMk: string;
  voiceOnlineEn: string;
  serbian: string;
  serbianLatin: string;
  bulgarian: string;
  cyrillicVoice: string;
  jumpTitle: string;
  skip: string;
  chapterCount: (n: number) => string;
  voiceEn: (name: string) => string;
  voiceMk: (name: string) => string;
  voiceFallback: (language: string, name: string) => string;
}

const en: Messages = {
  appTitle: "ORTHODOX NEW TESTAMENT & COMMENTARY",
  appShort: "ORTHODOX NEW TESTAMENT & COMMENTARY",
  continue: "Continue reading",
  comingSoon: "Coming soon",
  comingSoonDetail: "The text and notes for this book are still being prepared.",
  introduction: "Introduction",
  bibliography: "Bibliography",
  chapters: "Chapters",
  chapter: "Chapter",
  think: "Think about it",
  search: "Search",
  searchPlaceholder: "Search, or a reference such as John 3:16",
  searchHint: "John 3:16 · Јован 3,16 · Mt 5 · Дела 2",
  noResults: "No matches in the books that are loaded.",
  preparing: "Preparing the search index…",
  previous: "Previous",
  next: "Next",
  back: "Back",
  home: "Home",
  readAloud: "Read aloud",
  play: "Play",
  pause: "Pause",
  stop: "Stop",
  rate: "Reading speed",
  readHint: "Reads the verses, then the commentary.",
  resume: "Resume",
  closeRead: "Close read-aloud",
  sleep: "Sleep",
  sleepTimer: "Sleep timer",
  sleepOff: "Off",
  sleepMinutes: (n) => `${n} min`,
  sleepStopped: "Sleep timer stopped reading",
  hideSettings: "Hide settings",
  showSettings: "Show settings",
  whatToRead: "What to read",
  scopeAll: "Whole section",
  scopeScripture: "Scripture only",
  scopeCommentary: "Commentary only",
  scopeChapter: "Whole chapter",
  pillScripture: "Scripture",
  pillCommentary: "Commentary",
  listenChapter: "Whole chapter",
  scopeHint: {
    all: "Reads the heading, the verses, the commentary, then Think about it.",
    scripture: "Reads the heading and the verses only.",
    commentary: "Reads the heading, the commentary, then Think about it.",
    chapter: "Reads every section of this chapter (verses, commentary and Think about it) in order.",
  },
  readHintIntro: "Reads the introduction.",
  readingLanguage: "Reading language",
  langEn: "English",
  langMk: "Macedonian",
  langBoth: "English + Macedonian",
  speed: "Speed",
  listen: "Read aloud",
  voice: "Voice",
  voiceAuto: "Auto (best voice)",
  noVoices: "No voices found on this device yet",
  smaller: "Smaller text",
  larger: "Larger text",
  dark: "Dark",
  light: "Light",
  sideBySide: "Side by side",
  language: "Language",
  gospels: "Gospels",
  acts: "Acts",
  pauline: "Pauline epistles",
  general: "General epistles",
  revelation: "Revelation",
  notLoaded: "That passage is not in the loaded text yet.",
  inactiveChapters: "Dim chapters are not in the study notes yet.",
  loading: "Loading…",
  loadError: "The library could not be loaded.",
  retry: "Try again",
  unknownBook: "That book is not in the New Testament library.",
  missingSection: "This section is not in the loaded book.",
  bibleText: "Bible text",
  worksCited: "Works cited",
  credits:
    "The English Bible text is from the World English Bible (WEB), Public Domain. The Macedonian is from Свето Писмо, Стандардна Библија 2006 (MK2006D), Библиско здружение на Р. Македонија. The commentary draws on St John Chrysostom and the Orthodox Fathers.",
  nothingToRead: "There is nothing to read here.",
  voiceFailed: "The reading voice stopped. Try again.",
  voiceNoneEn: "This device has no English voice for read-aloud.",
  voiceNoneMk:
    "This device has no Macedonian, Serbian, Bulgarian, or other Cyrillic voice. On iPhone, add one in Settings → Accessibility → Spoken Content → Voices. An online Macedonian voice (Marija) can be turned on with an Azure Speech key.",
  voiceOnlineMk: "No Cyrillic voice on this device. Reading with the online Macedonian voice (Marija).",
  voiceOnlineEn: "Reading with the online English voice (Natasha).",
  serbian: "Serbian",
  serbianLatin: "Serbian (Latin)",
  bulgarian: "Bulgarian",
  cyrillicVoice: "a Cyrillic voice",
  jumpTitle: "Go to passage",
  skip: "Skip to content",
  chapterCount: (n) => `${n} chapters`,
  voiceEn: (name) => `Voice: ${name}.`,
  voiceMk: (name) => `Macedonian voice: ${name}.`,
  voiceFallback: (language, name) => `No Macedonian voice on this device. Using ${language}: ${name}.`,
};

const mk: Messages = {
  appTitle: "ПРАВОСЛАВЕН НОВ ЗАВЕТ И ТОЛКУВАЊЕ",
  appShort: "ПРАВОСЛАВЕН НОВ ЗАВЕТ И ТОЛКУВАЊЕ",
  continue: "Продолжи со читање",
  comingSoon: "Наскоро",
  comingSoonDetail: "Текстот и белешките за оваа книга сѐ уште се подготвуваат.",
  introduction: "Вовед",
  bibliography: "Библиографија",
  chapters: "Глави",
  chapter: "Глава",
  think: "Размисли",
  search: "Пребарување",
  searchPlaceholder: "Пребарај, или упатување како Јован 3,16",
  searchHint: "John 3:16 · Јован 3,16 · Mt 5 · Дела 2",
  noResults: "Нема совпаѓања во вчитаните книги.",
  preparing: "Се подготвува пребарувањето…",
  previous: "Претходно",
  next: "Следно",
  back: "Назад",
  home: "Дома",
  readAloud: "Читај на глас",
  play: "Пушти",
  pause: "Пауза",
  stop: "Запри",
  rate: "Брзина на читање",
  readHint: "Ги чита стиховите, па толкувањето.",
  resume: "Продолжи",
  closeRead: "Затвори го читањето",
  sleep: "Тајмер",
  sleepTimer: "Тајмер за спиење",
  sleepOff: "Исклучи",
  sleepMinutes: (n) => `${n} мин`,
  sleepStopped: "Тајмерот го запре читањето",
  hideSettings: "Скриј поставки",
  showSettings: "Прикажи поставки",
  whatToRead: "Што да се чита",
  scopeAll: "Цел дел",
  scopeScripture: "Само Свето Писмо",
  scopeCommentary: "Само толкување",
  scopeChapter: "Цела глава",
  pillScripture: "Свето Писмо",
  pillCommentary: "Толкување",
  listenChapter: "Цела глава",
  scopeHint: {
    all: "Ги чита насловот, стиховите, толкувањето, па Размисли.",
    scripture: "Ги чита само насловот и стиховите.",
    commentary: "Ги чита насловот, толкувањето, па Размисли.",
    chapter: "Ги чита сите делови од тековната глава (стихови, толкување и Размисли) по ред.",
  },
  readHintIntro: "Го чита воведот.",
  readingLanguage: "Јазик на читање",
  langEn: "Англиски",
  langMk: "Македонски",
  langBoth: "Англиски + македонски",
  speed: "Брзина",
  listen: "Читај на глас",
  voice: "Глас",
  voiceAuto: "Автоматски (најдобар глас)",
  noVoices: "Сѐ уште нема гласови на овој уред",
  smaller: "Помал текст",
  larger: "Поголем текст",
  dark: "Темно",
  light: "Светло",
  sideBySide: "Еден до друг",
  language: "Јазик",
  gospels: "Евангелија",
  acts: "Дела",
  pauline: "Павлови посланија",
  general: "Соборни посланија",
  revelation: "Откровение",
  notLoaded: "Тој дел сѐ уште го нема во вчитаниот текст.",
  inactiveChapters: "Затемнетите глави сѐ уште ги нема во белешките.",
  loading: "Се вчитува…",
  loadError: "Библиотеката не може да се вчита.",
  retry: "Обиди се повторно",
  unknownBook: "Таа книга ја нема во библиотеката на Новиот завет.",
  missingSection: "Овој дел го нема во вчитаната книга.",
  bibleText: "Библиски текст",
  worksCited: "Користени дела",
  credits:
    "Англискиот библиски текст е од World English Bible (WEB), јавна сопственост (Public Domain). Македонскиот е од Свето Писмо, Стандардна Библија 2006 (MK2006D), Библиско здружение на Р. Македонија. Толкувањето се потпира на св. Јован Златоуст и на православните отци.",
  nothingToRead: "Тука нема што да се прочита.",
  voiceFailed: "Читањето застана. Обиди се повторно.",
  voiceNoneEn: "На овој уред нема англиски глас за читање.",
  voiceNoneMk:
    "На овој уред нема македонски, српски, бугарски или друг кирилски глас. На iPhone додај глас во Settings → Accessibility → Spoken Content → Voices. Онлајн македонски глас (Марија) се вклучува со клуч од Azure Speech.",
  voiceOnlineMk: "На овој уред нема кирилски глас. Чита онлајн македонскиот глас (Марија).",
  voiceOnlineEn: "Чита онлајн англискиот глас (Наташа).",
  serbian: "српски",
  serbianLatin: "српски (латиница)",
  bulgarian: "бугарски",
  cyrillicVoice: "кирилски глас",
  jumpTitle: "Оди на местото",
  skip: "Кон содржината",
  chapterCount: (n) => `${n} глави`,
  voiceEn: (name) => `Глас: ${name}.`,
  voiceMk: (name) => `Македонски глас: ${name}.`,
  voiceFallback: (language, name) => `Нема македонски глас на овој уред. Се користи ${language}: ${name}.`,
};

export function messagesFor(lang: Lang): Messages {
  return lang === "mk" ? mk : en;
}

export function groupLabel(group: Group, ui: Messages): string {
  return ui[group];
}

export function describeSpeech(info: SpeechInfo, ui: Messages): string {
  if (info.kind === "empty") return ui.nothingToRead;
  if (info.kind === "failed") return ui.voiceFailed;
  if (info.kind === "online") return info.lang === "mk" ? ui.voiceOnlineMk : ui.voiceOnlineEn;
  if (info.kind === "none") return info.lang === "mk" ? ui.voiceNoneMk : ui.voiceNoneEn;
  if (info.lang === "en") return ui.voiceEn(info.name);
  if (info.tier === "macedonian") return ui.voiceMk(info.name);
  const language =
    info.tier === "serbian"
      ? ui.serbian
      : info.tier === "serbian-latin"
        ? ui.serbianLatin
        : info.tier === "bulgarian"
          ? ui.bulgarian
          : ui.cyrillicVoice;
  return ui.voiceFallback(language, info.name);
}

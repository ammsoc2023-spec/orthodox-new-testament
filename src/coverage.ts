import type { BookFile, Lang } from "./types";

export function chaptersPresent(book: BookFile): number[] {
  return [...new Set(book.sections.map((section) => section.chapter))].sort((a, b) => a - b);
}

export function formatRanges(nums: number[]): string {
  if (nums.length === 0) return "";
  const ranges: string[] = [];
  let start = nums[0];
  let prev = nums[0];
  for (const n of nums.slice(1)) {
    if (n === prev + 1) {
      prev = n;
      continue;
    }
    ranges.push(start === prev ? String(start) : `${start}–${prev}`);
    start = n;
    prev = n;
  }
  ranges.push(start === prev ? String(start) : `${start}–${prev}`);
  return ranges.join(", ");
}

/** Null when every chapter of the book has at least one section. */
export function coverageNote(book: BookFile, total: number, lang: Lang): string | null {
  const nums = chaptersPresent(book);
  if (nums.length === 0) return null;
  const complete = nums.length === total && nums[0] === 1 && nums[nums.length - 1] === total;
  if (complete) return null;
  const ranges = formatRanges(nums);
  return lang === "mk" ? `Глави ${ranges}` : `Chapters ${ranges}`;
}

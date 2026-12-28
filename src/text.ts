/** Fold text for search: case, Macedonian grave accents (ѐ ѝ), and other diacritics. */
export function foldMap(text: string): { folded: string; map: number[] } {
  let folded = "";
  const map: number[] = [];
  for (let i = 0; i < text.length; ) {
    const code = text.codePointAt(i);
    if (code === undefined) break;
    const ch = String.fromCodePoint(code);
    const next = i + ch.length;
    const cyrillic =
      (code >= 0x0400 && code <= 0x052f) || (code >= 0x2de0 && code <= 0x2dff) || (code >= 0xa640 && code <= 0xa69f);
    let piece = ch;
    if (ch === "ѐ" || ch === "Ѐ") piece = "е";
    else if (ch === "ѝ" || ch === "Ѝ") piece = "и";
    else if (!cyrillic) piece = ch.normalize("NFD").replace(/\p{M}/gu, "");
    else if (/^\p{M}$/u.test(ch)) piece = "";
    piece = piece.toLowerCase().replace(/['’ʼ]/g, "");
    for (let k = 0; k < piece.length; k += 1) {
      map.push(i);
      folded += piece[k];
    }
    i = next;
  }
  return { folded, map };
}

export function fold(text: string): string {
  return foldMap(text).folded;
}

export function bookToken(raw: string): string {
  return fold(raw)
    .replace(/\./g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^iii\b/, "3")
    .replace(/^ii\b/, "2")
    .replace(/^i\b/, "1");
}

export function queryTerms(query: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of query.split(/[^\p{L}\p{N}]+/u)) {
    const term = fold(part);
    if (term.length < 2 || seen.has(term)) continue;
    seen.add(term);
    out.push(term);
  }
  return out;
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function mergeRanges(ranges: Array<[number, number]>): Array<[number, number]> {
  const sorted = [...ranges].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const merged: Array<[number, number]> = [];
  for (const range of sorted) {
    const last = merged[merged.length - 1];
    if (!last || range[0] > last[1]) merged.push(range);
    else last[1] = Math.max(last[1], range[1]);
  }
  return merged;
}

export function highlightPlain(text: string, terms: string[]): string {
  if (terms.length === 0) return escapeHtml(text);
  const { folded, map } = foldMap(text);
  const ranges: Array<[number, number]> = [];
  for (const term of terms) {
    let from = 0;
    while (from < folded.length) {
      const at = folded.indexOf(term, from);
      if (at < 0) break;
      const start = map[at] ?? 0;
      const last = map[at + term.length - 1] ?? start;
      const char = text.codePointAt(last);
      const end = last + (char === undefined ? 0 : String.fromCodePoint(char).length);
      ranges.push([start, end]);
      from = at + term.length;
    }
  }
  let html = "";
  let cursor = 0;
  for (const [start, end] of mergeRanges(ranges)) {
    if (start < cursor) continue;
    html += escapeHtml(text.slice(cursor, start));
    html += `<mark>${escapeHtml(text.slice(start, end))}</mark>`;
    cursor = end;
  }
  html += escapeHtml(text.slice(cursor));
  return html;
}

export function plainText(text: string): string {
  return text
    .replace(/\*\*/g, "")
    .replace(/^#{1,3}\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function snippet(text: string, query: string, radius = 72): string | null {
  const terms = queryTerms(query);
  if (terms.length === 0) return null;
  const plain = plainText(text);
  const { folded, map } = foldMap(plain);
  let at = -1;
  let termLength = 0;
  for (const term of terms) {
    const found = folded.indexOf(term);
    if (found >= 0 && (at < 0 || found < at)) {
      at = found;
      termLength = term.length;
    }
  }
  if (at < 0) return null;
  const startFold = Math.max(0, at - radius);
  const endFold = Math.min(folded.length, at + termLength + radius);
  const start = map[startFold] ?? 0;
  const end = endFold >= map.length ? plain.length : (map[endFold] ?? plain.length);
  const html = highlightPlain(plain.slice(start, end), terms);
  return `${start > 0 ? "…" : ""}${html}${end < plain.length ? "…" : ""}`;
}

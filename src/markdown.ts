import { highlightPlain } from "./text";

export type MdBlock = { kind: "hr" } | { kind: "block"; html: string; speech: string };

function emphasis(text: string, terms: string[]): string {
  return text
    .split(/(\*[^*\n]+\*)/g)
    .map((part) => {
      const em = /^\*([^*\n]+)\*$/.exec(part);
      if (em) return `<em>${highlightPlain(em[1], terms)}</em>`;
      return highlightPlain(part, terms);
    })
    .join("");
}

function inline(text: string, terms: string[]): string {
  return text
    .split(/(\*\*[^*]+\*\*)/g)
    .map((part) => {
      const bold = /^\*\*([^*]+)\*\*$/.exec(part);
      if (bold) return `<strong>${emphasis(bold[1], terms)}</strong>`;
      return emphasis(part, terms);
    })
    .join("");
}

function spoken(text: string): string {
  return text.replace(/\*/g, "").replace(/\s+/g, " ").trim();
}

export function blocksFromMarkdown(md: string, terms: string[]): MdBlock[] {
  return md
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      if (part === "---" || part === "***") return { kind: "hr" as const };
      const heading = /^(#{1,3})\s+(.+)$/.exec(part);
      if (heading && !part.includes("\n")) {
        const level = Math.min(heading[1].length + 1, 4);
        return {
          kind: "block" as const,
          html: `<h${level}>${inline(heading[2], terms)}</h${level}>`,
          speech: spoken(heading[2]),
        };
      }
      return {
        kind: "block" as const,
        html: `<p>${inline(part, terms).replace(/\n/g, "<br>")}</p>`,
        speech: spoken(part),
      };
    });
}

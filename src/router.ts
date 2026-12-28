export type Route =
  | { page: "home" }
  | { page: "search"; q: string }
  | { page: "book"; code: string; missing?: string }
  | { page: "intro"; code: string }
  | { page: "bibliography"; code: string }
  | { page: "chapter"; code: string; chapter: number }
  | { page: "section"; code: string; id: string; q?: string };

export function parseHash(hash: string): Route {
  const raw = (hash.startsWith("#") ? hash.slice(1) : hash) || "/";
  const [path, query = ""] = raw.split("?");
  const params = new URLSearchParams(query);
  const parts = path.split("/").filter(Boolean);
  if (parts.length === 0) return { page: "home" };
  if (parts[0] === "search") return { page: "search", q: params.get("q") ?? "" };
  if (parts[0] === "book" && parts[1]) {
    const code = decodeURIComponent(parts[1]).toUpperCase();
    if (parts[2] === "intro") return { page: "intro", code };
    if (parts[2] === "bibliography") return { page: "bibliography", code };
    if (parts[2] === "chapter" && parts[3]) {
      const chapter = Number(parts[3]);
      if (!Number.isInteger(chapter) || chapter < 1) return { page: "book", code };
      return { page: "chapter", code, chapter };
    }
    if (parts[2] === "section" && parts[3]) {
      return { page: "section", code, id: decodeURIComponent(parts[3]), q: params.get("q") ?? undefined };
    }
    return { page: "book", code, missing: params.get("missing") ?? undefined };
  }
  return { page: "home" };
}

export function homeHref(): string {
  return "#/";
}
export function searchHref(q = ""): string {
  return q ? `#/search?q=${encodeURIComponent(q)}` : "#/search";
}
export function bookHref(code: string): string {
  return `#/book/${code}`;
}
export function introHref(code: string): string {
  return `#/book/${code}/intro`;
}
export function bibliographyHref(code: string): string {
  return `#/book/${code}/bibliography`;
}
export function chapterHref(code: string, chapter: number): string {
  return `#/book/${code}/chapter/${chapter}`;
}
export function sectionHref(code: string, id: string, q?: string): string {
  const base = `#/book/${code}/section/${encodeURIComponent(id)}`;
  return q ? `${base}?q=${encodeURIComponent(q)}` : base;
}

export function pageKey(route: Route): string {
  switch (route.page) {
    case "home":
      return "home";
    case "search":
      return "search";
    case "book":
      return `book:${route.code}`;
    case "intro":
      return `intro:${route.code}`;
    case "bibliography":
      return `bib:${route.code}`;
    case "chapter":
      return `ch:${route.code}:${route.chapter}`;
    case "section":
      return `sec:${route.code}:${route.id}`;
  }
}

type Listener = (route: Route) => void;
let route: Route = parseHash(typeof location === "undefined" ? "" : location.hash);
const listeners = new Set<Listener>();

function emit(): void {
  for (const listener of listeners) listener(route);
}

if (typeof window !== "undefined") {
  window.addEventListener("hashchange", () => {
    route = parseHash(location.hash);
    emit();
  });
}

export function getRoute(): Route {
  return route;
}

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function go(hash: string): void {
  const next = hash.startsWith("#") ? hash : `#${hash}`;
  if (location.hash === next) {
    route = parseHash(next);
    emit();
    return;
  }
  location.hash = next;
}

export function replaceHash(hash: string): void {
  const next = hash.startsWith("#") ? hash : `#${hash}`;
  history.replaceState(null, "", next);
  route = parseHash(location.hash);
  emit();
}

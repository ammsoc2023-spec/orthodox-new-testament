/** Whether the read-aloud bar is open. Kept outside the views so it stays open across section navigation. */
const KEY = "nt-study-readbar";
let open = false;
try {
  open = sessionStorage.getItem(KEY) === "1";
} catch {
  open = false;
}
/** Set by a "Whole chapter" button; the next section screen starts reading the whole chapter. */
let autoplayChapter = false;
export function requestChapterAutoplay(): void {
  autoplayChapter = true;
}
export function takeChapterAutoplay(): boolean {
  const value = autoplayChapter;
  autoplayChapter = false;
  return value;
}

const listeners = new Set<() => void>();

export function readBarOpen(): boolean {
  return open;
}

export function setReadBarOpen(next: boolean): void {
  if (open === next) return;
  open = next;
  try {
    sessionStorage.setItem(KEY, next ? "1" : "0");
  } catch {
    /* ignore */
  }
  listeners.forEach((listener) => listener());
}

export function subscribeReadBar(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Whether the read-aloud settings are tucked away (minimized). Saved in localStorage so it
 * stays minimized across sections, chapters and reloads until the user maximizes it again.
 * Default: expanded, so a first-time user can see and set the options. */
const MIN_KEY = "nt-study-readbar-min";
let minimized = false;
try {
  minimized = localStorage.getItem(MIN_KEY) === "1";
} catch {
  minimized = false;
}

export function readBarMinimized(): boolean {
  return minimized;
}

export function setReadBarMinimized(next: boolean): void {
  if (minimized === next) return;
  minimized = next;
  try {
    localStorage.setItem(MIN_KEY, next ? "1" : "0");
  } catch {
    /* ignore */
  }
  listeners.forEach((listener) => listener());
}

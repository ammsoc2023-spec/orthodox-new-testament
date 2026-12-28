import type { Hit } from "./search";
import type { Lang } from "./types";

let worker: Worker | null = null;
let starting: Promise<boolean> | null = null;
let nextId = 1;
const pending = new Map<number, (hits: Hit[]) => void>();

/** Index the library on a worker so the search box stays usable. */
export function ensureIndex(): Promise<boolean> {
  if (starting) return starting;
  if (typeof Worker === "undefined") {
    starting = Promise.resolve(false);
    return starting;
  }
  starting = new Promise((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (!ok) {
        worker?.terminate();
        worker = null;
      }
      resolve(ok);
    };
    const timer = window.setTimeout(() => finish(false), 12000);
    try {
      worker = new Worker(new URL("./search-worker.ts", import.meta.url), { type: "module" });
    } catch {
      finish(false);
      return;
    }
    worker.onmessage = (event: MessageEvent<{ type: string; id?: number; hits?: Hit[] }>) => {
      if (event.data.type === "ready") finish(true);
      else if (event.data.type === "error") finish(false);
      else if (event.data.type === "hits" && typeof event.data.id === "number") {
        pending.get(event.data.id)?.(event.data.hits ?? []);
        pending.delete(event.data.id);
      }
    };
    worker.onerror = () => finish(false);
    worker.postMessage({ type: "index" });
  });
  return starting;
}

export function queryIndex(query: string, lang: Lang): Promise<Hit[]> {
  if (!worker) return Promise.resolve([]);
  const id = nextId;
  nextId += 1;
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      pending.delete(id);
      resolve([]);
    }, 4000);
    pending.set(id, (hits) => {
      window.clearTimeout(timer);
      resolve(hits);
    });
    worker?.postMessage({ type: "search", id, query, lang });
  });
}

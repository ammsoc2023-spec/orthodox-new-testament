import { beforeEach, describe, expect, it, vi } from "vitest";

function fakeStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, String(v)),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
  };
}

describe("read-aloud bar minimize preference", () => {
  beforeEach(() => {
    vi.resetModules();
    (globalThis as Record<string, unknown>).localStorage = fakeStorage();
    (globalThis as Record<string, unknown>).sessionStorage = fakeStorage();
  });

  it("starts expanded when nothing is saved", async () => {
    const bar = await import("../../src/readbar");
    expect(bar.readBarMinimized()).toBe(false);
  });

  it("saves minimized and restores it after a reload", async () => {
    let bar = await import("../../src/readbar");
    bar.setReadBarMinimized(true);
    expect(localStorage.getItem("nt-study-readbar-min")).toBe("1");

    vi.resetModules(); // simulate a page reload with the same localStorage
    bar = await import("../../src/readbar");
    expect(bar.readBarMinimized()).toBe(true);

    bar.setReadBarMinimized(false);
    vi.resetModules();
    bar = await import("../../src/readbar");
    expect(bar.readBarMinimized()).toBe(false);
  });

  it("notifies subscribers when the preference changes", async () => {
    const bar = await import("../../src/readbar");
    const listener = vi.fn();
    const unsubscribe = bar.subscribeReadBar(listener);
    bar.setReadBarMinimized(true);
    bar.setReadBarMinimized(true);
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });
});

import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";

const shots = "/opt/cursor/artifacts";

async function voices(page: Page, list: Array<{ name: string; lang: string; localService?: boolean }>) {
  await page.addInitScript((installed) => {
    class Utterance {
      text: string;
      lang = "";
      rate = 1;
      voice: { name: string; lang: string } | null = null;
      onend: (() => void) | null = null;
      onerror: ((event: { error?: string }) => void) | null = null;
      constructor(text?: string) {
        this.text = text ?? "";
      }
    }
    const synth = {
      getVoices: () => installed,
      speak(utterance: Utterance) {
        window.setTimeout(() => utterance.onend?.(), 500);
      },
      cancel() {},
      pause() {},
      resume() {},
      addEventListener() {},
      removeEventListener() {},
    };
    Object.defineProperty(window, "SpeechSynthesisUtterance", { configurable: true, value: Utterance });
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: synth });
  }, list);
}

async function fresh(page: Page) {
  await page.addInitScript(() => localStorage.clear());
}

async function noOverflow(page: Page) {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(extra).toBeLessThanOrEqual(1);
}

test.beforeAll(() => {
  mkdirSync(shots, { recursive: true });
});

test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("reads, searches, and speaks in English and Macedonian", async ({ page }) => {
    await fresh(page);
    await voices(page, [
      { name: "Karen", lang: "en-AU", localService: true },
      { name: "Milena", lang: "sr-RS", localService: true },
    ]);
    await page.goto("/#/");
    await expect(page.getByRole("heading", { name: "ORTHODOX NEW TESTAMENT & COMMENTARY" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Matthew/ })).toContainText("28 chapters");
    await expect(page.getByRole("link", { name: /^Mark/ })).toContainText("16 chapters");
    await expect(page.getByRole("link", { name: /^Acts/ })).toContainText("28 chapters");
    await expect(page.getByText("Coming soon")).toHaveCount(0);
    await expect(page.locator("footer")).toContainText(
      "The English Bible text is from the World English Bible (WEB), Public Domain.",
    );
    await noOverflow(page);
    await page.screenshot({ path: `${shots}/home-mobile-en.png`, fullPage: true });

    await page.getByRole("link", { name: /Matthew/ }).click();
    await expect(page.getByRole("heading", { name: "Matthew", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "1", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "28", exact: true })).toBeVisible();
    await expect(page.getByText("Chapters 5–7")).toHaveCount(0);
    await page.screenshot({ path: `${shots}/book-matthew.png`, fullPage: false });
    await page.getByRole("link", { name: "5", exact: true }).click();
    await page.getByRole("link", { name: "The Beatitudes" }).click();
    await expect(page.getByRole("heading", { name: "The Beatitudes" })).toBeVisible();
    await expect(page.getByText("And seeing the multitudes")).toBeVisible();
    await expect(page.locator(".commentary strong").first()).toBeVisible();
    await expect(page.getByText("Think about it")).toBeVisible();
    await noOverflow(page);
    await page.screenshot({ path: `${shots}/section-beatitudes.png`, fullPage: false });
    await page.locator(".think").scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${shots}/section-think.png`, fullPage: false });

    await page.getByRole("button", { name: "Read aloud" }).click();
    await expect(page.locator(".voice-note")).toContainText("Karen");
    await expect(page.locator(".is-reading")).toBeVisible();
    await page.screenshot({ path: `${shots}/read-aloud-en.png`, fullPage: false });
    await page.getByRole("button", { name: "Stop", exact: true }).click();
    await expect(page.locator(".voice-note")).toContainText("Reads the heading, the verses, the commentary, then Think about it.");

    await page.getByRole("button", { name: "МК" }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "mk");
    await expect(page.getByRole("heading", { name: "Блаженствата" })).toBeVisible();
    await expect(page.getByText("Размисли")).toBeVisible();
    await page.evaluate(async () => {
      await document.fonts.load('16px "Noto Serif"', "ѐѝ");
      if (!document.fonts.check('16px "Noto Serif"', "ѐѝ")) throw new Error("Noto Serif is missing ѐ or ѝ");
    });
    await noOverflow(page);
    await page.screenshot({ path: `${shots}/section-mk.png`, fullPage: false });
    await page.getByRole("button", { name: "Читај на глас" }).click();
    await expect(page.locator(".voice-note")).toContainText("Milena");
    await expect(page.locator(".voice-note")).toContainText("српски");
    await page.getByRole("button", { name: "Запри" }).click();

    await page.goto("/#/");
    await expect(page.getByText("Продолжи со читање")).toBeVisible();
    await expect(page.getByRole("link", { name: "Матеј. 28 глави" })).toBeVisible();
    await expect(page.getByRole("link", { name: /^Марко/ })).toContainText("16 глави");
    await expect(page.getByText("Наскоро")).toHaveCount(0);
    await page.screenshot({ path: `${shots}/home-mobile-mk.png`, fullPage: false });

    await page.getByRole("link", { name: "Пребарување" }).click();
    const box = page.getByRole("textbox", { name: "Пребарување" });
    await box.fill("Јован 3,16");
    await page.getByRole("link", { name: /Исусовиот разговор со Никодим/ }).click();
    await expect(page.getByRole("heading", { name: "Исусовиот разговор со Никодим" })).toBeVisible();
    await expect(page.locator(".verse", { hasText: "Бог толку го возљуби светот" })).toBeVisible();
    await page.screenshot({ path: `${shots}/john-3-16-mk.png`, fullPage: false });

    await page.getByRole("link", { name: "Пребарување" }).click();
    await page.getByRole("textbox", { name: "Пребарување" }).fill("Дела 1,8");
    await page.getByRole("link", { name: /Дела 1,6–11/ }).click();
    await expect(page.locator("h1")).toBeVisible();
    await page.goBack();
    await page.getByRole("textbox", { name: "Пребарување" }).fill("се уште");
    await expect(page.locator("mark").first()).toBeVisible();
    await noOverflow(page);
    await page.screenshot({ path: `${shots}/search-mk.png`, fullPage: false });
  });
});

test.describe("desktop", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("shows both languages, a larger size, and dark mode", async ({ page }) => {
    await fresh(page);
    await voices(page, [{ name: "Karen", lang: "en-AU", localService: true }]);
    await page.goto("/#/book/MAT/section/MAT-5-1");
    await expect(page.getByRole("heading", { name: "The Beatitudes" })).toBeVisible();
    await page.getByRole("button", { name: "Side by side" }).click();
    await expect(page.locator(".col-label")).toHaveCount(2);
    await expect(page.getByText("And seeing the multitudes")).toBeVisible();
    await expect(page.getByText("Кога го виде народот")).toBeVisible();
    await noOverflow(page);
    await page.screenshot({ path: `${shots}/desktop-bilingual.png`, fullPage: false });
    await page.getByRole("button", { name: "Larger text" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-font", "1");
    await page.getByRole("button", { name: "Dark" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.screenshot({ path: `${shots}/desktop-dark.png`, fullPage: false });

    await page.getByRole("link", { name: "Search" }).click();
    await page.getByRole("textbox", { name: "Search" }).fill("John 3:16");
    await page.getByRole("link", { name: /Jesus and Nicodemus/ }).click();
    await expect(page.getByRole("heading", { name: "Jesus and Nicodemus: Born from Above" })).toBeVisible();
    await expect(page.locator(".verse", { hasText: "For God so loved the world" })).toBeVisible();
    await page.getByRole("link", { name: "Search" }).click();
    await page.getByRole("textbox", { name: "Search" }).fill("Rev 21:4");
    await expect(page.getByRole("link", { name: /All Things New/ })).toBeVisible();
    await page.getByRole("textbox", { name: "Search" }).fill("Rom 8:28");
    await expect(page.getByRole("link", { name: /Future Glory/ })).toBeVisible();
    await page.getByRole("textbox", { name: "Search" }).fill("Mt 5");
    await page.getByRole("link", { name: /Matthew 5:1–12/ }).click();
    await expect(page.getByRole("heading", { name: "The Beatitudes" })).toBeVisible();
    await page.getByRole("link", { name: "Search" }).click();
    await page.getByRole("textbox", { name: "Search" }).fill("multitudes");
    await expect(page.getByRole("link", { name: /The Beatitudes/ })).toBeVisible();
    await page.screenshot({ path: `${shots}/search-en.png`, fullPage: false });
  });

  test("uses the online Macedonian voice when the phone has none", async ({ page }) => {
    await fresh(page);
    await voices(page, [{ name: "Karen", lang: "en-AU", localService: true }]);
    await page.route("**/api/tts", async (route) => {
      if (route.request().method() === "GET") {
        await route.fulfill({ json: { configured: true, voice: "mk-MK-MarijaNeural" } });
        return;
      }
      const samples = 800;
      const wav = Buffer.alloc(44 + samples * 2);
      wav.write("RIFF", 0);
      wav.writeUInt32LE(36 + samples * 2, 4);
      wav.write("WAVE", 8);
      wav.write("fmt ", 12);
      wav.writeUInt32LE(16, 16);
      wav.writeUInt16LE(1, 20);
      wav.writeUInt16LE(1, 22);
      wav.writeUInt32LE(8000, 24);
      wav.writeUInt32LE(16000, 28);
      wav.writeUInt16LE(2, 32);
      wav.writeUInt16LE(16, 34);
      wav.write("data", 36);
      wav.writeUInt32LE(samples * 2, 40);
      await route.fulfill({ status: 200, contentType: "audio/wav", body: wav });
    });
    await page.goto("/#/book/MAT/section/MAT-5-1");
    await page.getByRole("button", { name: "МК" }).click();
    await page.getByRole("button", { name: "Читај на глас" }).click();
    await expect(page.locator(".voice-note")).toContainText("Марија");
    await page.screenshot({ path: `${shots}/read-aloud-online-mk.png`, fullPage: false });
  });
});

test("works again after the connection drops", async ({ page }) => {
  await fresh(page);
  await voices(page, [{ name: "Karen", lang: "en-AU", localService: true }]);
  await page.goto("/#/");
  await expect(page.getByRole("heading", { name: "ORTHODOX NEW TESTAMENT & COMMENTARY" })).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(async () => {
        if (!navigator.serviceWorker.controller) return 0;
        let count = 0;
        for (const name of await caches.keys()) count += (await (await caches.open(name)).keys()).length;
        return count;
      }),
    )
    .toBeGreaterThanOrEqual(30);
  const pids = execFileSync("ps", ["-eo", "pid,args"], { encoding: "utf8" })
    .split("\n")
    .filter((entry) => entry.includes("vite") && entry.includes("--port 4173"))
    .map((entry) => Number(entry.trim().split(/\s+/)[0]))
    .filter((pid) => Number.isInteger(pid) && pid > 0);
  for (const pid of pids) {
    try {
      process.kill(pid, "SIGKILL");
    } catch {
      /* already gone */
    }
  }
  await expect
    .poll(async () => {
      try {
        await fetch("http://127.0.0.1:4173/");
        return "up";
      } catch {
        return "down";
      }
    })
    .toBe("down");
  const cached = await page.evaluate(async () => {
    const names = await caches.keys();
    let count = 0;
    for (const name of names) count += (await (await caches.open(name)).keys()).length;
    try {
      const response = await fetch("/");
      return { ok: response.ok, status: response.status, count, sw: Boolean(navigator.serviceWorker.controller) };
    } catch (error) {
      return { error: String(error), count, sw: Boolean(navigator.serviceWorker.controller) };
    }
  });
  expect(cached).toMatchObject({ ok: true });
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "ORTHODOX NEW TESTAMENT & COMMENTARY" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Matthew/ })).toContainText("28 chapters");
});

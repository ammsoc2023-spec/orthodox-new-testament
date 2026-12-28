import { expect, test, type Page } from "@playwright/test";

const shots = "/workspace/nt_speaker/artifacts";

async function voices(page: Page) {
  await page.addInitScript(() => {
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
      getVoices: () => [
        { name: "Karen", lang: "en-AU", localService: true },
        { name: "Milena", lang: "sr-RS", localService: true },
      ],
      speak(utterance: Utterance) {
        const w = window as unknown as { __spoken?: Array<{ text: string; voice: string | null; lang: string }> };
        (w.__spoken ||= []).push({ text: utterance.text, voice: utterance.voice?.name ?? null, lang: utterance.lang });
        window.setTimeout(() => utterance.onend?.(), 100);
      },
      cancel() {},
      pause() {},
      resume() {},
      addEventListener() {},
      removeEventListener() {},
    };
    Object.defineProperty(window, "SpeechSynthesisUtterance", { configurable: true, value: Utterance });
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: synth });
  });
}

async function spoken(page: Page) {
  return page.evaluate(() => (window as unknown as { __spoken?: Array<{ text: string; voice: string | null }> }).__spoken ?? []);
}

async function noOverflow(page: Page) {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(extra).toBeLessThanOrEqual(1);
}

for (const vp of [
  { name: "mobile", width: 390, height: 844 },
  { name: "desktop", width: 1280, height: 800 },
]) {
  test.describe(vp.name, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    test("speaker button, what to read, language and speed", async ({ page }) => {
      await page.addInitScript(() => localStorage.clear());
      await voices(page);
      await page.goto("/#/book/MAT/section/MAT-5-1");
      await expect(page.getByRole("heading", { name: "The Beatitudes" })).toBeVisible();
      const speaker = page.getByRole("button", { name: "Read aloud" });
      await expect(speaker).toBeVisible();
      await expect(page.locator("#ttsBar")).toHaveCount(0);
      // Previous / Next stay available at the end of the section while the bar is closed.
      await expect(page.locator(".section-nav")).toBeVisible();
      await noOverflow(page);
      await page.screenshot({ path: `${shots}/${vp.name}-closed.png` });

      await speaker.click();
      await expect(page.locator("#ttsBar")).toBeVisible();
      await expect(page.locator(".voice-note")).toContainText("Karen");
      await expect(speaker).toHaveAttribute("aria-expanded", "true");
      const what = page.getByLabel("What to read");
      await expect(what).toHaveValue("all");
      await expect(what.locator("option")).toHaveText(["Whole section", "Scripture only", "Commentary only"]);
      await noOverflow(page);
      await page.screenshot({ path: `${shots}/${vp.name}-open-en.png` });

      // Whole section reads heading, verses, commentary and Think about it.
      await expect.poll(async () => (await spoken(page)).some((s) => s.text.startsWith("Think about it"))).toBe(true);
      let texts = (await spoken(page)).map((s) => s.text);
      expect(texts[0]).toBe("Matthew 5:1–12.");
      expect(texts.some((t) => t.startsWith("And seeing the multitudes"))).toBe(true);

      // Scripture only.
      await page.evaluate(() => ((window as unknown as { __spoken: unknown[] }).__spoken = []));
      await what.selectOption("scripture");
      await expect(page.locator(".voice-note")).toContainText("Karen");
      await page.waitForTimeout(4000);
      texts = (await spoken(page)).map((s) => s.text);
      expect(texts.some((t) => t.startsWith("And seeing the multitudes"))).toBe(true);
      expect(texts.some((t) => t.includes("Teacher sits down"))).toBe(false);
      expect(texts.some((t) => t.startsWith("Think about it"))).toBe(false);
      await page.screenshot({ path: `${shots}/${vp.name}-scripture.png` });

      // Commentary only.
      await page.evaluate(() => ((window as unknown as { __spoken: unknown[] }).__spoken = []));
      await what.selectOption("commentary");
      await expect.poll(async () => (await spoken(page)).some((s) => s.text.startsWith("Think about it"))).toBe(true);
      texts = (await spoken(page)).map((s) => s.text);
      expect(texts.some((t) => t.startsWith("And seeing the multitudes"))).toBe(false);
      expect(texts.some((t) => t.includes("Teacher sits down"))).toBe(true);

      // Pause / resume / stop (restart so reading is still in progress).
      await page.getByRole("button", { name: "Stop", exact: true }).click();
      await page.getByRole("button", { name: "Play" }).click();
      await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
      await page.getByRole("button", { name: "Pause" }).click();
      await expect(page.getByRole("button", { name: "Resume" })).toBeVisible();
      await page.getByRole("button", { name: "Resume" }).click();
      await page.getByRole("button", { name: "Stop", exact: true }).click();
      await expect(page.locator(".voice-note")).toContainText("Reads the heading, the commentary");

      // Speed.
      await page.getByLabel("Reading speed").selectOption("1.25");
      await expect(page.getByLabel("Reading speed")).toHaveValue("1.25");

      // Reading language: Macedonian, then both.
      await page.evaluate(() => ((window as unknown as { __spoken: unknown[] }).__spoken = []));
      await page.getByLabel("Reading language").selectOption("mk");
      await page.getByRole("button", { name: "Play" }).click();
      await expect(page.locator(".voice-note")).toContainText("Milena");
      await expect.poll(async () => (await spoken(page)).length).toBeGreaterThan(0);
      expect((await spoken(page))[0].text).toBe("Матеј 5,1–12.");

      await page.evaluate(() => ((window as unknown as { __spoken: unknown[] }).__spoken = []));
      await page.getByLabel("Reading language").selectOption("both");
      await expect
        .poll(async () => {
          const list = await spoken(page);
          return list.some((s) => s.voice === "Karen") && list.some((s) => s.voice === "Milena");
        })
        .toBe(true);
      const order = await spoken(page);
      expect(order.findIndex((s) => s.voice === "Milena")).toBeGreaterThan(order.findIndex((s) => s.voice === "Karen"));

      // Next from the bar.
      await page.locator(".dock-nav").getByRole("link", { name: /^Next/ }).click();
      await expect(page.getByRole("heading", { name: "The Beatitudes" })).toHaveCount(0);
      await expect(page.locator("h1")).toBeVisible();
      await expect(page.locator("#ttsBar")).toHaveCount(0);

      // Macedonian labels.
      await page.getByRole("button", { name: "МК" }).click();
      await page.getByRole("button", { name: "Читај на глас" }).click();
      await expect(page.locator("#ttsBar")).toBeVisible();
      await expect(page.getByLabel("Што да се чита").locator("option")).toHaveText([
        "Цел дел",
        "Само Свето Писмо",
        "Само толкување",
      ]);
      await expect(page.getByLabel("Јазик на читање")).toBeVisible();
      await noOverflow(page);
      await page.screenshot({ path: `${shots}/${vp.name}-open-mk.png` });

      // Dark mode and larger text.
      await page.getByRole("button", { name: "Темно" }).click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Поголем текст" }).click();
      await expect(page.locator("html")).toHaveAttribute("data-font", "3");
      await noOverflow(page);
      await page.screenshot({ path: `${shots}/${vp.name}-open-mk-dark-large.png` });
      await page.getByRole("button", { name: "Затвори го читањето" }).click();
      await expect(page.locator("#ttsBar")).toHaveCount(0);
      await expect(page.locator(".section-nav")).toBeVisible();

      // Search and reference jump still work.
      await page.getByRole("link", { name: "Пребарување" }).click();
      await page.getByRole("textbox", { name: "Пребарување" }).fill("Јован 3,16");
      await page.getByRole("link", { name: /Исусовиот разговор со Никодим/ }).click();
      await expect(page.getByRole("heading", { name: "Исусовиот разговор со Никодим" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Читај на глас" })).toBeVisible();

      // Introduction screen has the speaker too.
      await page.goto("/#/book/MAT/intro");
      await page.getByRole("button", { name: "EN" }).click();
      await page.getByRole("button", { name: "Read aloud" }).click();
      await expect(page.locator("#ttsBar")).toBeVisible();
      await expect(page.getByLabel("What to read")).toHaveCount(0);
      await page.screenshot({ path: `${shots}/${vp.name}-intro.png` });
    });
  });
}

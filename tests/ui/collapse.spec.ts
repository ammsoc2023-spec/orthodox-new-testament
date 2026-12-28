import { expect, test, type Page } from "@playwright/test";

const shots = "/workspace/nt_collapse/shots";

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
    const w = window as unknown as { __pending?: Utterance[] };
    const synth = {
      getVoices: () => [
        { name: "Karen", lang: "en-AU", localService: true },
        { name: "Milena", lang: "sr-RS", localService: true },
      ],
      speak(utterance: Utterance) {
        (w.__pending ||= []).push(utterance);
      },
      cancel() {
        w.__pending = [];
      },
      pause() {},
      resume() {},
      addEventListener() {},
      removeEventListener() {},
    };
    Object.defineProperty(window, "SpeechSynthesisUtterance", { configurable: true, value: Utterance });
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: synth });
  });
}

async function overflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

test.use({ viewport: { width: 390, height: 844 } });

test("read-aloud bar minimizes, maximizes, and remembers the choice", async ({ page }) => {
  await voices(page);
  await page.goto("/#/book/MAT/section/MAT-3-1");
  await page.getByRole("button", { name: "Read aloud" }).click();
  const bar = page.locator("#ttsBar");
  await expect(bar).toBeVisible();

  // Default on first open: expanded.
  await expect(bar).toHaveAttribute("data-minimized", "false");
  await expect(bar.locator("#ttsSettings")).toBeVisible();
  await expect(bar.locator(".dock-nav")).toBeVisible();
  const hide = bar.getByRole("button", { name: "Hide settings", exact: true });
  await expect(hide).toBeVisible();
  const hideBox = await hide.boundingBox();
  expect(hideBox!.height).toBeGreaterThanOrEqual(44);
  expect(hideBox!.width).toBeGreaterThanOrEqual(44);
  const expanded = await bar.boundingBox();
  await page.screenshot({ path: shots + "/390-maximized.png" });

  // Minimize.
  await hide.click();
  await expect(bar).toHaveAttribute("data-minimized", "true");
  await expect(bar.locator("#ttsSettings")).toHaveCount(0);
  await expect(bar.locator(".dock-nav")).toHaveCount(0);
  await expect(bar.locator(".scope-pill")).toHaveCount(0);
  for (const name of ["Stop", "Sleep timer", "Show settings", "Close read-aloud"]) {
    await expect(bar.getByRole("button", { name, exact: true })).toBeVisible();
  }
  const show = bar.getByRole("button", { name: "Show settings", exact: true });
  const showBox = await show.boundingBox();
  expect(showBox!.height).toBeGreaterThanOrEqual(44);
  const compact = await bar.boundingBox();
  expect(compact!.height).toBeLessThan(expanded!.height * 0.5);
  // Top row stays on one line: every top-row button shares the same vertical centre.
  const centres = await bar.locator(".tr.top .tb").evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      return Math.round(r.top + r.height / 2);
    }),
  );
  expect(new Set(centres).size).toBe(1);
  expect(await overflow(page)).toBeLessThanOrEqual(1);
  // Most of the screen is left for the text.
  expect(compact!.height / 844).toBeLessThan(0.25);
  await page.screenshot({ path: shots + "/390-minimized.png" });

  // Sleep presets open right under the compact bar without expanding the settings.
  await bar.locator(".sleep-btn").click();
  await expect(page.locator("#sleepPicker")).toBeVisible();
  await expect(bar).toHaveAttribute("data-minimized", "true");
  await expect(bar.locator("#ttsSettings")).toHaveCount(0);
  await page.screenshot({ path: shots + "/390-minimized-sleep.png" });
  await page.locator("#sleepPicker").getByRole("button", { name: "5 min", exact: true }).click();
  await expect(page.locator("#sleepPicker")).toHaveCount(0);
  await expect(bar.locator(".sleep-btn")).toContainText(/4:5\d|5:00/);
  await expect(bar).toHaveAttribute("data-minimized", "true");
  expect(await overflow(page)).toBeLessThanOrEqual(1);
  await page.screenshot({ path: shots + "/390-minimized-countdown.png" });

  // Stays minimized across Next navigation.
  await bar.locator(".dock-nav").count();
  await page.evaluate(() => {
    location.hash = "#/book/MAT/section/MAT-3-13";
  });
  await page.waitForTimeout(400);
  if (!(await bar.isVisible())) {
    // Section ids may differ; fall back to the in-page Next link if present.
  }
  await expect(bar).toBeVisible();
  await expect(bar).toHaveAttribute("data-minimized", "true");

  // Stays minimized after reload.
  await page.reload();
  await expect(bar).toBeVisible();
  await expect(bar).toHaveAttribute("data-minimized", "true");
  expect(await page.evaluate(() => localStorage.getItem("nt-study-readbar-min"))).toBe("1");

  // Maximize again, and that is remembered too.
  await bar.getByRole("button", { name: "Show settings", exact: true }).click();
  await expect(bar).toHaveAttribute("data-minimized", "false");
  await expect(bar.locator("#ttsSettings")).toBeVisible();
  await page.reload();
  await expect(bar).toHaveAttribute("data-minimized", "false");
  await expect(bar.locator("#ttsSettings")).toBeVisible();

  // Macedonian labels.
  await bar.getByRole("button", { name: "Hide settings", exact: true }).click();
  await page.getByRole("button", { name: "МК", exact: true }).click();
  await expect(bar).toBeVisible();
  await expect(bar.getByRole("button", { name: "Прикажи поставки", exact: true })).toBeVisible();
  expect(await overflow(page)).toBeLessThanOrEqual(1);
  await page.screenshot({ path: shots + "/390-mk-minimized.png" });
  await bar.getByRole("button", { name: "Прикажи поставки", exact: true }).click();
  await expect(bar.getByRole("button", { name: "Скриј поставки", exact: true })).toBeVisible();
  await expect(bar.locator("#ttsSettings")).toBeVisible();
  await page.screenshot({ path: shots + "/390-mk-maximized.png" });
});

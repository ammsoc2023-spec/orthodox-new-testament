import { expect, test, type Page } from "@playwright/test";

const shots = "/workspace/nt_sleep_backup/shots";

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
    const w = window as unknown as { __pending?: Utterance[]; __cancelled?: number };
    const synth = {
      getVoices: () => [
        { name: "Karen", lang: "en-AU", localService: true },
        { name: "Milena", lang: "sr-RS", localService: true },
      ],
      speak(utterance: Utterance) {
        (w.__pending ||= []).push(utterance);
      },
      cancel() {
        w.__cancelled = (w.__cancelled ?? 0) + 1;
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

test("sleep timer on a 390px phone", async ({ page }) => {
  await voices(page);
  await page.clock.install();
  await page.goto("/#/book/MAT/section/MAT-5-1");
  await page.getByRole("button", { name: "Read aloud", exact: true }).click();
  const bar = page.locator("#ttsBar");
  await expect(bar).toBeVisible();
  const sleepBtn = bar.locator(".sleep-btn");
  await expect(sleepBtn).toContainText("Sleep");
  const box = await sleepBtn.boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44);
  await page.screenshot({ path: shots + "/390-en-bar.png" });

  await sleepBtn.click();
  const picker = page.locator("#sleepPicker");
  await expect(picker).toBeVisible();
  await expect(picker.getByRole("button")).toHaveText(["Off", "5 min", "10 min", "15 min", "30 min", "45 min", "60 min"]);
  expect(await overflow(page)).toBeLessThanOrEqual(1);
  await page.screenshot({ path: shots + "/390-en-picker.png" });

  await picker.getByRole("button", { name: "15 min", exact: true }).click();
  await expect(picker).toHaveCount(0);
  await expect(sleepBtn).toContainText("15:00");
  await page.clock.runFor(8_000);
  await expect(sleepBtn).toContainText("14:52");
  await page.screenshot({ path: shots + "/390-en-active.png" });

  // Tapping the active timer reopens the picker; the chosen preset is marked.
  await sleepBtn.click();
  await expect(picker.getByRole("button", { name: "15 min", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.screenshot({ path: shots + "/390-en-active-picker.png" });

  // Next section keeps the timer running.
  await sleepBtn.click();
  await bar.locator(".dock-nav").getByRole("link", { name: /^Next/ }).click();
  await page.waitForTimeout(300);
  await expect(bar).toBeVisible();
  await expect(sleepBtn).toHaveClass(/on/);
  const before = await sleepBtn.innerText();

  // Let the timer run out: reading stops and the notice shows.
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await page.clock.runFor(16 * 60_000);
  await expect(bar.locator(".voice-note")).toHaveText("Sleep timer stopped reading");
  await expect(sleepBtn).toContainText("Sleep");
  await expect(bar.getByRole("button", { name: "Stop", exact: true })).toBeDisabled();
  await page.screenshot({ path: shots + "/390-en-fired.png" });

  // Playing again clears the notice.
  await bar.locator(".tb.main").click();
  await expect(bar.locator(".voice-note")).not.toHaveText("Sleep timer stopped reading");

  // Manual Stop cancels an active timer.
  await sleepBtn.click();
  await picker.getByRole("button", { name: "30 min", exact: true }).click();
  await expect(sleepBtn).toContainText(/^(🌙)?\s*30:00|29:/);
  await bar.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(sleepBtn).toContainText("Sleep");

  // Close cancels an active timer.
  await bar.locator(".tb.main").click();
  await sleepBtn.click();
  await picker.getByRole("button", { name: "10 min", exact: true }).click();
  await expect(sleepBtn).toContainText("10:00");
  await bar.getByRole("button", { name: "Close read-aloud", exact: true }).click();
  await expect(bar).toHaveCount(0);
  await page.getByRole("button", { name: "Read aloud", exact: true }).click();
  await expect(sleepBtn).toContainText("Sleep");

  // Macedonian
  await page.getByRole("button", { name: "МК", exact: true }).click();
  if (!(await bar.isVisible())) await page.getByRole("button", { name: "Читај на глас", exact: true }).click();
  await expect(sleepBtn).toContainText("Тајмер");
  await sleepBtn.click();
  await expect(picker.getByRole("button")).toHaveText(["Исклучи", "5 мин", "10 мин", "15 мин", "30 мин", "45 мин", "60 мин"]);
  expect(await overflow(page)).toBeLessThanOrEqual(1);
  await page.screenshot({ path: shots + "/390-mk-picker.png" });
  await picker.getByRole("button", { name: "5 мин", exact: true }).click();
  await page.screenshot({ path: shots + "/390-mk-active.png" });
  await bar.locator(".tb.main").click();
  await page.clock.runFor(6 * 60_000);
  await expect(bar.locator(".voice-note")).toHaveText("Тајмерот го запре читањето");
  expect(await overflow(page)).toBeLessThanOrEqual(1);
  await page.screenshot({ path: shots + "/390-mk-fired.png" });
  console.log("before-next countdown", before);
});

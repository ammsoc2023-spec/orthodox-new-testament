import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  SLEEP_PRESETS,
  cancelSleep,
  clearSleepFired,
  formatCountdown,
  setSleepExpireHandler,
  sleepState,
  startSleep,
  subscribeSleep,
} from "../../src/sleep";

describe("sleep timer countdown", () => {
  it("formats minutes and seconds", () => {
    expect(formatCountdown(0)).toBe("0:00");
    expect(formatCountdown(999)).toBe("0:01");
    expect(formatCountdown(14 * 60_000 + 52_000)).toBe("14:52");
    expect(formatCountdown(60 * 60_000)).toBe("60:00");
    expect(formatCountdown(-5)).toBe("0:00");
  });

  it("offers the requested presets", () => {
    expect(SLEEP_PRESETS).toEqual([5, 10, 15, 30, 45, 60]);
  });
});

describe("sleep timer state", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-22T08:00:00Z"));
    cancelSleep();
    setSleepExpireHandler(null);
  });
  afterEach(() => {
    cancelSleep();
    setSleepExpireHandler(null);
    vi.useRealTimers();
  });

  it("counts down and fires once at the deadline", () => {
    const expired = vi.fn();
    setSleepExpireHandler(expired);
    startSleep(15);
    expect(sleepState().deadline).not.toBeNull();
    expect(sleepState().minutes).toBe(15);
    expect(formatCountdown(sleepState().remaining)).toBe("15:00");

    vi.advanceTimersByTime(8_000);
    expect(formatCountdown(sleepState().remaining)).toBe("14:52");
    expect(expired).not.toHaveBeenCalled();

    vi.advanceTimersByTime(15 * 60_000 - 8_000);
    expect(expired).toHaveBeenCalledTimes(1);
    expect(sleepState().deadline).toBeNull();
    expect(sleepState().fired).toBe(true);

    vi.advanceTimersByTime(60_000);
    expect(expired).toHaveBeenCalledTimes(1);
  });

  it("uses the wall clock, so time passed while timers were throttled still counts", () => {
    const expired = vi.fn();
    setSleepExpireHandler(expired);
    startSleep(5);
    // Jump the clock without running interval callbacks (as when the tab is suspended).
    vi.setSystemTime(Date.now() + 6 * 60_000);
    vi.advanceTimersByTime(1000);
    expect(expired).toHaveBeenCalledTimes(1);
    expect(sleepState().fired).toBe(true);
  });

  it("cancel stops the countdown without firing", () => {
    const expired = vi.fn();
    setSleepExpireHandler(expired);
    startSleep(10);
    vi.advanceTimersByTime(30_000);
    cancelSleep();
    expect(sleepState().deadline).toBeNull();
    expect(sleepState().fired).toBe(false);
    vi.advanceTimersByTime(20 * 60_000);
    expect(expired).not.toHaveBeenCalled();
  });

  it("choosing a new preset restarts the countdown", () => {
    startSleep(5);
    vi.advanceTimersByTime(60_000);
    startSleep(30);
    expect(sleepState().minutes).toBe(30);
    expect(formatCountdown(sleepState().remaining)).toBe("30:00");
  });

  it("clearSleepFired removes the notice after the timer ran out", () => {
    startSleep(5);
    vi.advanceTimersByTime(5 * 60_000 + 1000);
    expect(sleepState().fired).toBe(true);
    clearSleepFired();
    expect(sleepState().fired).toBe(false);
  });

  it("starting again after firing clears the notice", () => {
    startSleep(5);
    vi.advanceTimersByTime(5 * 60_000 + 1000);
    startSleep(10);
    expect(sleepState().fired).toBe(false);
    expect(sleepState().deadline).not.toBeNull();
  });

  it("notifies subscribers on start, ticks and cancel", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeSleep(listener);
    startSleep(5);
    expect(listener).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(3000);
    expect(listener.mock.calls.length).toBeGreaterThan(1);
    cancelSleep();
    unsubscribe();
    const calls = listener.mock.calls.length;
    startSleep(5);
    expect(listener.mock.calls.length).toBe(calls);
  });
});

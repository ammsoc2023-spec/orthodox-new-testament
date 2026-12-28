/**
 * Sleep timer for read-aloud. Uses a wall-clock deadline checked every second (and whenever the
 * page becomes visible again), so the countdown stays right even if the browser throttles timers.
 * Lives outside the views so it keeps running when moving between sections.
 */
export const SLEEP_PRESETS = [5, 10, 15, 30, 45, 60];

interface SleepState {
  deadline: number | null;
  minutes: number | null;
  remaining: number;
  /** True after the timer ran out, until the next reading starts or the bar is closed. */
  fired: boolean;
}

let state: SleepState = { deadline: null, minutes: null, remaining: 0, fired: false };
let ticker: number | null = null;
const listeners = new Set<() => void>();
let onExpire: (() => void) | null = null;

function emit(): void {
  listeners.forEach((listener) => listener());
}

function check(): void {
  if (state.deadline == null) return;
  const remaining = state.deadline - Date.now();
  if (remaining <= 0) {
    state = { deadline: null, minutes: null, remaining: 0, fired: true };
    stopTicker();
    try {
      onExpire?.();
    } finally {
      emit();
    }
    return;
  }
  if (Math.ceil(remaining / 1000) !== Math.ceil(state.remaining / 1000)) {
    state = { ...state, remaining };
    emit();
  }
}

function startTicker(): void {
  if (ticker != null) return;
  ticker = globalThis.setInterval(check, 1000) as unknown as number;
}

function stopTicker(): void {
  if (ticker == null) return;
  globalThis.clearInterval(ticker);
  ticker = null;
}

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") check();
  });
}

export function sleepState(): SleepState {
  return state;
}

export function subscribeSleep(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The active reader registers how to stop itself when the timer runs out. */
export function setSleepExpireHandler(handler: (() => void) | null): void {
  onExpire = handler;
}

export function startSleep(minutes: number): void {
  const ms = minutes * 60_000;
  state = { deadline: Date.now() + ms, minutes, remaining: ms, fired: false };
  startTicker();
  emit();
}

export function cancelSleep(): void {
  if (state.deadline == null && !state.fired) return;
  state = { deadline: null, minutes: null, remaining: 0, fired: false };
  stopTicker();
  emit();
}

export function clearSleepFired(): void {
  if (!state.fired) return;
  state = { ...state, fired: false };
  emit();
}

/** mm:ss, e.g. 14:52 or 60:00. */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

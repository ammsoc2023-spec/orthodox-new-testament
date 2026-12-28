/**
 * Keeps the phone screen on while read-aloud is playing (Screen Wake Lock API).
 * Released on pause, stop, close and when leaving the screen. Browsers drop the lock when the
 * page is hidden, so it is requested again when the app comes back while still reading.
 */
interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
}

let lock: WakeLockSentinelLike | null = null;
let pending = false;
let want = false;

function request(): void {
  const nav = navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinelLike> } };
  if (!want || pending || document.visibilityState === "hidden") return;
  if (lock && !lock.released) return;
  if (!nav.wakeLock?.request) return;
  pending = true;
  nav.wakeLock.request("screen").then(
    (sentinel) => {
      pending = false;
      if (!want) {
        void sentinel.release().catch(() => undefined);
        return;
      }
      lock = sentinel;
    },
    () => {
      pending = false;
    },
  );
}

export function keepAwake(on: boolean): void {
  want = on;
  if (on) {
    request();
    return;
  }
  const current = lock;
  lock = null;
  if (current && !current.released) void current.release().catch(() => undefined);
}

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && want) request();
  });
}

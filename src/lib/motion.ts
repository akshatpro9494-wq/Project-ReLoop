/**
 * Centralized Adaptive Motion Configuration
 * - Animates compositor-friendly transform and opacity properties only.
 * - Supports 60 Hz, 90 Hz, 120 Hz, 144 Hz, and up to 165 FPS via browser-native
 *   requestAnimationFrame pacing with time-based progression.
 * - Note: Exact display refresh-rate detection and strict frame-rate locking across
 *   all browser/OS compositors cannot be guaranteed on every client device.
 */
export const TARGET_MAX_FPS = 165;
export const MIN_FRAME_INTERVAL_MS = 1000 / TARGET_MAX_FPS; // ~6.06ms

export const SPRING_TACTILE = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 34,
  mass: 0.75,
};

export const SPRING_SHEET = {
  type: 'spring' as const,
  stiffness: 340,
  damping: 32,
  mass: 0.85,
};

export const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Time-based animation loop clamped to avoid unnecessary rendering above 165 FPS
 * while never artificially capping capable 90/120/144/165Hz displays to 60 FPS.
 */
export function startAdaptiveRafLoop(
  onFrame: (dtSeconds: number, elapsedSeconds: number) => boolean | void
): () => void {
  if (typeof window === 'undefined' || prefersReducedMotion()) {
    return () => {};
  }
  let rafId = 0;
  let stopped = false;
  let startTime = performance.now();
  let lastRender = startTime;

  const tick = (now: number) => {
    if (stopped) return;
    const elapsedMs = now - lastRender;
    if (elapsedMs >= MIN_FRAME_INTERVAL_MS * 0.92) {
      const dtSeconds = Math.min(0.1, elapsedMs / 1000);
      lastRender = now;
      const keepRunning = onFrame(dtSeconds, (now - startTime) / 1000);
      if (keepRunning === false) {
        stopped = true;
        return;
      }
    }
    rafId = window.requestAnimationFrame(tick);
  };

  rafId = window.requestAnimationFrame(tick);
  return () => {
    stopped = true;
    window.cancelAnimationFrame(rafId);
  };
}

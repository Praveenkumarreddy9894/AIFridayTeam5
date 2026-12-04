/** After this many failed sign-ins for one username from one address, pause that pair. */
export const MAX_FAILED_LOGINS = 5;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000;

export type LoginLimiter = {
  /** Seconds until the next attempt is allowed, or undefined if allowed now. */
  retryAfterSeconds(key: string): number | undefined;
  recordFailure(key: string): void;
  reset(key: string): void;
};

/** In-memory failed-login counter (single server process; resets on restart). */
export function createLoginLimiter(now: () => number = Date.now): LoginLimiter {
  const failures = new Map<string, { count: number; windowStart: number }>();

  const current = (key: string) => {
    const entry = failures.get(key);
    if (entry && now() - entry.windowStart >= LOGIN_WINDOW_MS) {
      failures.delete(key);
      return undefined;
    }
    return entry;
  };

  return {
    retryAfterSeconds(key) {
      const entry = current(key);
      if (!entry || entry.count < MAX_FAILED_LOGINS) return undefined;
      return Math.ceil((entry.windowStart + LOGIN_WINDOW_MS - now()) / 1000);
    },
    recordFailure(key) {
      const entry = current(key);
      if (entry) entry.count += 1;
      else failures.set(key, { count: 1, windowStart: now() });
    },
    reset(key) {
      failures.delete(key);
    },
  };
}

import "server-only";

const WINDOW_MS = 60_000;
const REQUESTS_PER_WINDOW = 10;
const requestTimes = new Map<number, number[]>();

export function consumeDashboardAiRateLimit(userId: number, now = Date.now()): { allowed: boolean; retryAfterSeconds: number } {
  const cutoff = now - WINDOW_MS;
  const active = (requestTimes.get(userId) ?? []).filter((timestamp) => timestamp > cutoff);
  if (active.length >= REQUESTS_PER_WINDOW) {
    const retryAt = active[0] + WINDOW_MS;
    requestTimes.set(userId, active);
    return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((retryAt - now) / 1_000)) };
  }
  active.push(now);
  requestTimes.set(userId, active);
  return { allowed: true, retryAfterSeconds: 0 };
}

export function resetDashboardAiRateLimitForTests() {
  requestTimes.clear();
}


export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAtMs: number;
  retryAfterSeconds: number;
}

const buckets = new Map<string, number[]>();

/**
 * Sliding-window in-memory rate limiter for per-user / per-key operation protection.
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  nowMs: number = Date.now(),
): RateLimitResult {
  const windowStart = nowMs - windowMs;
  const existing = buckets.get(key) ?? [];
  const active = existing.filter((ts) => ts > windowStart);

  if (active.length >= limit) {
    const oldest = active[0] ?? nowMs;
    const resetAtMs = oldest + windowMs;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((resetAtMs - nowMs) / 1000),
    );
    buckets.set(key, active);
    return {
      allowed: false,
      limit,
      remaining: 0,
      resetAtMs,
      retryAfterSeconds,
    };
  }

  active.push(nowMs);
  buckets.set(key, active);

  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - active.length),
    resetAtMs: nowMs + windowMs,
    retryAfterSeconds: 0,
  };
}

export function resetRateLimitsForTests(): void {
  buckets.clear();
}

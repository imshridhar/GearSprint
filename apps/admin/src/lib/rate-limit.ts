type RateLimitEntry = {
  count: number;
  resetAt: number;
};

export function createSlidingRateLimiter(maxRequests: number, windowMs: number) {
  const store = new Map<string, RateLimitEntry>();

  function prune(now: number) {
    if (store.size <= 2000) return;
    for (const [key, entry] of store.entries()) {
      if (now > entry.resetAt) {
        store.delete(key);
      }
    }
  }

  return {
    isLimited(key: string): boolean {
      const now = Date.now();
      prune(now);
      const entry = store.get(key);
      if (!entry || now > entry.resetAt) {
        store.set(key, { count: 1, resetAt: now + windowMs });
        return false;
      }
      if (entry.count >= maxRequests) {
        return true;
      }
      entry.count += 1;
      return false;
    },
    checkOnly(key: string): boolean {
      const now = Date.now();
      const entry = store.get(key);
      if (!entry || now > entry.resetAt) return false;
      return entry.count >= maxRequests;
    },
    recordFailure(key: string): boolean {
      return this.isLimited(key);
    },
  };
}

export function getClientIp(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    "unknown"
  );
}

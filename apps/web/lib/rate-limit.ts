type RateLimitRecord = {
  count: number;
  resetAt: number;
};

export function createRateLimiter(options: {
  maxRequests: number;
  windowMs: number;
  maxEntries?: number;
}) {
  const cache = new Map<string, RateLimitRecord>();
  const maxEntries = options.maxEntries ?? 2000;

  function prune(): void {
    const now = Date.now();
    for (const [key, record] of cache.entries()) {
      if (now > record.resetAt) {
        cache.delete(key);
      }
    }
  }

  return {
    isAllowed(key: string): boolean {
      const now = Date.now();
      if (cache.size >= maxEntries) {
        prune();
        if (cache.size >= maxEntries) {
          const firstKey = cache.keys().next().value;
          if (firstKey) cache.delete(firstKey);
        }
      }

      const record = cache.get(key);
      if (!record || now > record.resetAt) {
        cache.set(key, { count: 1, resetAt: now + options.windowMs });
        return true;
      }

      if (record.count >= options.maxRequests) {
        return false;
      }

      record.count += 1;
      return true;
    },
  };
}

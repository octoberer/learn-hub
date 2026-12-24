// Cache only raw shared indexes. Per-account projections are built after
// authentication, outside this cache. Rejected loads never replace good data.
export function createDisplayCache(ttl = 10000) {
  const entries = new Map();
  return {
    read(key, load) {
      const cached = entries.get(key);
      if (cached && cached.until > Date.now()) return cached.value;
      const entry = { until: Date.now() + ttl };
      entry.value = Promise.resolve().then(load).catch(error => {
        if (entries.get(key) === entry) entries.delete(key);
        throw error;
      });
      // Store the promise so overlapping renders share the same R2 request.
      // Invalidation detaches that promise even if its read is still in flight.
      entries.set(key, entry);
      return entry.value;
    },
    invalidate(key) { entries.delete(key); },
  };
}

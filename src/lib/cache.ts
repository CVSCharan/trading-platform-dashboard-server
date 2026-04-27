const cacheStore = new Map<string, { data: any; expiresAt: number }>();

export const Cache = {
  get<T>(key: string): T | null {
    const item = cacheStore.get(key);
    if (!item) return null;
    if (Date.now() > item.expiresAt) {
      cacheStore.delete(key);
      return null;
    }
    return item.data;
  },
  
  set(key: string, data: any, ttlSeconds: number = 60): void {
    cacheStore.set(key, {
      data,
      expiresAt: Date.now() + ttlSeconds * 1000
    });
  },

  clear(): void {
    cacheStore.clear();
  }
};

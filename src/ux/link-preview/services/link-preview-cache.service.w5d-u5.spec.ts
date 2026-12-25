import { LinkPreviewCacheService } from './link-preview-cache.service';

const STORAGE_KEY = 'LinkPreviewCache_q16qy4aOCzm2';

interface CachedPreviewEntry {
  'og:title': string;
  timestampMs: number;
}

describe('LinkPreviewCacheService (W5D-U5 / S20-16)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('positive: stores, retrieves, and reloads valid cache entries from localStorage', () => {
    const svc = new LinkPreviewCacheService();
    const now = Date.now();
    const entry: CachedPreviewEntry = { 'og:title': 'DotOS Docs', timestampMs: now };

    svc.updateCacheItem('k1', entry);
    expect(svc.size).toBe(1);
    expect(svc.getCacheItem('k1')).toEqual(entry);

    const reloaded = new LinkPreviewCacheService();
    expect(reloaded.size).toBe(1);
    expect(reloaded.getCacheItem('k1')).toEqual(entry);
  });

  it('positive: enforces maxEntries with LRU eviction and refreshes recency on reads and updates', () => {
    const svc = new LinkPreviewCacheService();
    svc.maxEntries = 3;
    const now = Date.now();

    svc.updateCacheItem('a', { 'og:title': 'A', timestampMs: now });
    svc.updateCacheItem('b', { 'og:title': 'B', timestampMs: now });
    svc.updateCacheItem('c', { 'og:title': 'C', timestampMs: now });
    expect(svc.size).toBe(3);

    // Reading 'a' promotes it to most-recently-used; 'b' becomes least-recently-used
    expect(svc.getCacheItem('a')).toEqual({ 'og:title': 'A', timestampMs: now });

    // Inserting 'd' evicts 'b'
    svc.updateCacheItem('d', { 'og:title': 'D', timestampMs: now });
    expect(svc.size).toBe(3);
    expect(svc.getCacheItem('b')).toBeUndefined();
    expect(svc.getCacheItem('a')).toBeDefined();
    expect(svc.getCacheItem('c')).toBeDefined();
    expect(svc.getCacheItem('d')).toBeDefined();

    // Verify localStorage stays bounded to 3 keys
    const persisted = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Record<string, unknown>;
    expect(Object.keys(persisted).length).toBe(3);
    expect(persisted['b']).toBeUndefined();
  });

  it('negative: prunes expired entries on load, get, update, and clearExpired', () => {
    const now = Date.now();
    const eightDaysAgo = now - 1000 * 60 * 60 * 24 * 8;
    const freshTs = now - 1000 * 60;

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        staleOnLoad: { 'og:title': 'Old', timestampMs: eightDaysAgo },
        validOnLoad: { 'og:title': 'Fresh', timestampMs: freshTs },
      })
    );

    // Loading automatically purges expired keys and re-persists
    const svc = new LinkPreviewCacheService();
    expect(svc.size).toBe(1);
    expect(svc.getCacheItem('staleOnLoad')).toBeUndefined();
    expect(svc.getCacheItem('validOnLoad')).toEqual({ 'og:title': 'Fresh', timestampMs: freshTs });

    const persistedAfterLoad = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Record<string, unknown>;
    expect(persistedAfterLoad['staleOnLoad']).toBeUndefined();

    // Reading with a tighter maxAgeMs evicts the now-expired item immediately
    expect(svc.getCacheItem('validOnLoad', 1000)).toBeUndefined();
    expect(svc.size).toBe(0);

    // Updating automatically drops already-expired siblings
    svc.maxCacheAgeMs = 5000;
    svc.updateCacheItem('shortLived', { 'og:title': 'Short', timestampMs: now - 4000 });
    expect(svc.size).toBe(1);
    svc.maxCacheAgeMs = 1000;
    expect(svc.clearExpired()).toBe(true);
    expect(svc.size).toBe(0);
  });

  it('negative: handles malformed, null, or non-object localStorage payloads safely', () => {
    for (const raw of ['{invalid-json', 'null', '[]', '"primitive"', '123']) {
      localStorage.setItem(STORAGE_KEY, raw);
      let svc: LinkPreviewCacheService | undefined;
      expect(() => {
        svc = new LinkPreviewCacheService();
      }).not.toThrow();
      expect(svc?.size).toBe(0);
      expect(svc?.getCacheItem('missing')).toBeUndefined();
    }
  });

  it('negative: recovers gracefully from localStorage QuotaExceededError by evicting oldest half and retrying', () => {
    const warnSpy = spyOn(console, 'warn').and.stub();
    const svc = new LinkPreviewCacheService();
    const now = Date.now();
    svc.updateCacheItem('k1', { 'og:title': '1', timestampMs: now });
    svc.updateCacheItem('k2', { 'og:title': '2', timestampMs: now });
    svc.updateCacheItem('k3', { 'og:title': '3', timestampMs: now });

    const originalSetItem = Storage.prototype.setItem;
    let callCount = 0;
    const setItemSpy = spyOn(Storage.prototype, 'setItem').and.callFake(function (
      this: Storage,
      key: string,
      value: string
    ) {
      callCount += 1;
      if (callCount === 1) {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      }
      return originalSetItem.call(this, key, value);
    });

    expect(() => svc.updateCacheItem('k4', { 'og:title': '4', timestampMs: now })).not.toThrow();
    expect(callCount).toBe(2);
    expect(svc.size).toBe(2);
    expect(svc.getCacheItem('k1')).toBeUndefined();
    expect(svc.getCacheItem('k4')).toBeDefined();
    expect(warnSpy).not.toHaveBeenCalled();

    setItemSpy.and.callThrough();
  });

  it('negative: SecurityError in private mode warns without evicting in-memory cache entries', () => {
    const warnSpy = spyOn(console, 'warn').and.stub();
    const svc = new LinkPreviewCacheService();
    const now = Date.now();
    svc.updateCacheItem('k1', { 'og:title': '1', timestampMs: now });
    svc.updateCacheItem('k2', { 'og:title': '2', timestampMs: now });
    svc.updateCacheItem('k3', { 'og:title': '3', timestampMs: now });

    const setItemSpy = spyOn(Storage.prototype, 'setItem').and.callFake(() => {
      throw new DOMException('Access is denied for this document', 'SecurityError');
    });

    expect(() => svc.updateCacheItem('k4', { 'og:title': '4', timestampMs: now })).not.toThrow();
    expect(setItemSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(svc.size).toBe(4);
    expect(svc.getCacheItem('k1')).toBeDefined();
    expect(svc.getCacheItem('k2')).toBeDefined();
    expect(svc.getCacheItem('k3')).toBeDefined();
    expect(svc.getCacheItem('k4')).toBeDefined();

    setItemSpy.and.callThrough();
  });
});

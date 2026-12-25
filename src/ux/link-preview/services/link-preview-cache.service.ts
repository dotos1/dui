/**
 * @fileoverview Module `src/ux/link-preview/services/link-preview-cache.service.ts` providing link preview cache service definitions and implementation.
 * @zh 模块文件 `src/ux/link-preview/services/link-preview-cache.service.ts`，提供链接预览缓存服务相关的定义与实现。
 */

import { Injectable } from '@angular/core';

/**
 * Default maximum number of cached link preview entries retained in memory and localStorage.
 * @zh 内存与 localStorage 链接预览缓存的默认最大条目数上限。
 */
const DEFAULT_MAX_CACHE_ENTRIES = 200;

/**
 * Default maximum age in milliseconds for cached link preview entries (7 days).
 * @zh 链接预览缓存条目的默认最大存活时长（毫秒，默认 7 天）。
 */
const DEFAULT_MAX_CACHE_AGE_MS = 1000 * 60 * 60 * 24 * 7;

/**
 * Injectable Angular service `LinkPreviewCacheService` managing link preview cache service state and operations in `src/ux/link-preview/services`.
 * @zh 可注入的 Angular 服务 `LinkPreviewCacheService`，管理 `src/ux/link-preview/services` 中的链接预览缓存服务状态与业务操作。
 */
@Injectable()
export class LinkPreviewCacheService {
   /**
    * Holds the current cache state in LRU order (oldest first, most recently used last).
    * @zh 属性 `cache`（类型：`Map<string, unknown>`），按 LRU 顺序存储内存缓存条目（队首最旧、队尾最新）。
    */
   private cache: Map<string, unknown> = new Map();

   /**
    * Maximum number of entries retained in memory and localStorage before LRU eviction.
    * @zh 属性 `maxEntries`（类型：`number`），内存与本地存储允许保留的最大缓存条目数（默认值：`200`）。
    */
   public maxEntries = DEFAULT_MAX_CACHE_ENTRIES;

   /**
    * Maximum age in milliseconds before a cached item with `timestampMs` is evicted as expired.
    * @zh 属性 `maxCacheAgeMs`（类型：`number`），缓存条目最大有效期毫秒数（默认值：`604800000`）。
    */
   public maxCacheAgeMs = DEFAULT_MAX_CACHE_AGE_MS;

   /**
    * localStorage cache key
    * @zh 属性 `localStorageKey`（类型：`string`），用于存储或配置本地存储键（默认值：`'LinkPreviewCache_q16qy4aOCzm2'`）。
    */
   private localStorageKey = 'LinkPreviewCache_q16qy4aOCzm2';

   /**
    * Creates an instance of `LinkPreviewCacheService` and initializes its dependencies and internal state.
    * @zh 创建 `LinkPreviewCacheService` 实例，并初始化其依赖项与内部状态。
    */
   constructor() {
      this.loadCacheFromLocalStorage();
   }

   /**
    * Gets the current number of cached entries (`size: number`).
    * @zh 获取当前缓存条目数量（`size: number`）。
    */
   public get size(): number {
      return this.cache.size;
   }

   /**
    * Checks whether a cached entry has expired based on its `timestampMs` field.
    * @zh 根据条目的 `timestampMs` 字段判断是否已超过有效期。
    * @param item - item parameter (`unknown`) / 条目参数（`unknown`）
    * @param now - now parameter (`number`) / 当前时间戳参数（`number`）
    * @param maxAgeMs - max age ms parameter (`number`) / 最大有效毫秒数参数（`number`）
    * @returns Result of type `boolean` / 类型为 `boolean` 的返回值
    */
   private isExpired(item: unknown, now: number, maxAgeMs: number): boolean {
      if (maxAgeMs < 0 || !item || typeof item !== 'object') {
         return false;
      }
      const ts = (item as { timestampMs?: unknown }).timestampMs;
      if (typeof ts !== 'number' || !Number.isFinite(ts)) {
         return false;
      }
      return now - ts > maxAgeMs;
   }

   /**
    * Removes all expired entries from the in-memory cache.
    * @zh 清理内存缓存中已超过有效期的过期条目。
    * @param maxAgeMs - max age ms parameter (`number`) / 最大有效毫秒数参数（`number`）
    * @returns Result of type `boolean` / 类型为 `boolean` 的返回值
    */
   private pruneExpired(maxAgeMs: number = this.maxCacheAgeMs): boolean {
      const now = Date.now();
      let removed = false;
      for (const [key, item] of this.cache.entries()) {
         if (this.isExpired(item, now, maxAgeMs)) {
            this.cache.delete(key);
            removed = true;
         }
      }
      return removed;
   }

   /**
    * Evicts least-recently-used entries until cache size is within `maxEntries`.
    * @zh 按 LRU 策略淘汰最久未使用的条目，使缓存大小不超过 `maxEntries`。
    * @returns Result of type `boolean` / 类型为 `boolean` 的返回值
    */
   private evictOverflow(): boolean {
      const limit = Number.isFinite(this.maxEntries) ? Math.max(0, Math.floor(this.maxEntries)) : DEFAULT_MAX_CACHE_ENTRIES;
      let evicted = false;
      while (this.cache.size > limit) {
         const oldestKey: string | undefined = this.cache.keys().next().value;
         if (oldestKey === undefined) {
            break;
         }
         this.cache.delete(oldestKey);
         evicted = true;
      }
      return evicted;
   }

   /**
    * Serializes the in-memory LRU cache to a plain object preserving insertion order.
    * @zh 将内存 LRU 缓存转换为保持顺序的普通对象以便持久化。
    * @returns Result of type `Record<string, unknown>` / 类型为 `Record<string, unknown>` 的返回值
    */
   private serializeCache(): Record<string, unknown> {
      const plain: Record<string, unknown> = {};
      this.cache.forEach((value, key) => {
         plain[key] = value;
      });
      return plain;
   }

   /**
    * Try to load the cache from localstorage
    * @zh 执行 `loadCacheFromLocalStorage`，用于加载缓存从本地存储。
    */
   private loadCacheFromLocalStorage(): void {
      this.cache = new Map();
      try {
         const raw = localStorage.getItem(this.localStorageKey);
         if (!raw) {
            return;
         }
         const parsed: unknown = JSON.parse(raw);
         if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            return;
         }
         for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
            this.cache.set(key, value);
         }
         const pruned = this.pruneExpired();
         const evicted = this.evictOverflow();
         if (pruned || evicted) {
            this.saveCache();
         }
      } catch (e) {
         this.cache = new Map();
      }
   }

   /**
    * Update item in RAM cache
    * @zh 执行 `updateCacheItem`，用于更新缓存条目。
    * @param cacheKey - cache key parameter (`string`) / 缓存键参数（`string`）
    * @param data - data parameter (`any`) / 数据参数（`any`）
    */
   public updateCacheItem(cacheKey: string, data): void {
      if (!this.cache) {
         this.cache = new Map();
      }
      this.pruneExpired();
      if (this.cache.has(cacheKey)) {
         this.cache.delete(cacheKey);
      }
      if (!this.isExpired(data, Date.now(), this.maxCacheAgeMs)) {
         this.cache.set(cacheKey, data);
      }
      this.evictOverflow();
      this.saveCache();
   }

   /**
    * Get item from cache
    * @zh 执行 `getCacheItem`，用于获取缓存条目。
    * @param cacheKey - cache key parameter (`string`) / 缓存键参数（`string`）
    * @param maxAgeMs - max age ms parameter (`number`) / 最大有效毫秒数参数（`number`）
    */
   public getCacheItem(cacheKey: string, maxAgeMs: number = this.maxCacheAgeMs) {
      let cacheData;
      try {
         if (!this.cache || !this.cache.has(cacheKey)) {
            return undefined;
         }
         cacheData = this.cache.get(cacheKey);
         if (this.isExpired(cacheData, Date.now(), maxAgeMs)) {
            this.cache.delete(cacheKey);
            this.saveCache();
            return undefined;
         }
         // 命中有效条目后刷新 LRU 顺序至最新位置
         this.cache.delete(cacheKey);
         this.cache.set(cacheKey, cacheData);
      } catch (e) {
         cacheData = undefined;
      }

      if (!cacheData) {
         cacheData = undefined;
      }

      return cacheData;
   }

   /**
    * Removes expired entries and persists changes to localStorage.
    * @zh 手动清理全部过期条目并在有清理时写回 localStorage。
    * @param maxAgeMs - max age ms parameter (`number`) / 最大有效毫秒数参数（`number`）
    * @returns Result of type `boolean` / 类型为 `boolean` 的返回值
    */
   public clearExpired(maxAgeMs: number = this.maxCacheAgeMs): boolean {
      const removed = this.pruneExpired(maxAgeMs);
      if (removed) {
         this.saveCache();
      }
      return removed;
   }

   /**
    * Determines whether a storage exception represents a quota exceeded condition.
    * @zh 判断存储异常是否属于配额溢出（区分于隐私模式 `SecurityError` 等其他存储异常）。
    * @param err - err parameter (`unknown`) / 异常对象参数（`unknown`）
    * @returns Result of type `boolean` / 类型为 `boolean` 的返回值
    */
   private isQuotaExceededError(err: unknown): boolean {
      if (!err || typeof err !== 'object') {
         return false;
      }
      const storageErr = err as { name?: unknown; code?: unknown };
      return (
         storageErr.name === 'QuotaExceededError' ||
         storageErr.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
         storageErr.code === 22 ||
         storageErr.code === 1014
      );
   }

   /**
    * Save whole cache to localStorage
    * @zh 执行 `saveCache`，用于保存缓存。
    */
   public saveCache(): void {
      try {
         localStorage.setItem(this.localStorageKey, JSON.stringify(this.serializeCache()));
      } catch (e) {
         // 仅在配额溢出时淘汰最旧一半条目并重试一次；隐私模式 SecurityError 等错误仅告警并保留内存缓存
         if (this.isQuotaExceededError(e) && this.cache.size > 1) {
            const dropCount = Math.ceil(this.cache.size / 2);
            for (let i = 0; i < dropCount; i++) {
               const oldestKey: string | undefined = this.cache.keys().next().value;
               if (oldestKey === undefined) {
                  break;
               }
               this.cache.delete(oldestKey);
            }
            try {
               localStorage.setItem(this.localStorageKey, JSON.stringify(this.serializeCache()));
               return;
            } catch (retryErr) {
               console.warn('Failed to save OgLinkPreviewCache in localStorage!', retryErr);
               return;
            }
         }
         console.warn('Failed to save OgLinkPreviewCache in localStorage!', e);
      }
   }
}

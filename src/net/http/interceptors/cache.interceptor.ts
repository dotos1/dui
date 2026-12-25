/**
 * @fileoverview Module `src/net/http/interceptors/cache.interceptor.ts` providing cache interceptor definitions and implementation.
 * @zh 模块文件 `src/net/http/interceptors/cache.interceptor.ts`，提供缓存拦截器相关的定义与实现。
 */

import { Injectable, Optional } from "@angular/core";
import {
  HttpEvent,
  HttpHeaders,
  HttpRequest,
  HttpHandler,
  HttpInterceptor,
  HttpResponse
} from "@angular/common/http";
import { Observable, of } from "rxjs";
import { tap } from "rxjs/operators";
import { LocalStorageService } from "@dotos1/dui/core/storage";

/**
 * Headers that partition cached responses across authentication, tenant, user, and locale contexts.
 * @zh 用于隔离认证、租户、用户与语言上下文的请求头列表。
 */
const ISOLATION_HEADERS: readonly string[] = [
  'Authorization',
  'X-Tenant-Id',
  'X-Tenant',
  'Tenant-Id',
  'X-Org-Id',
  'X-User-Id',
  'X-Dotos-Lang',
  'Accept-Language',
];

/**
 * Storage keys checked when `Authorization` header is not yet attached on the request.
 * @zh 请求尚未附加 `Authorization` 头时用于识别当前登录身份的本地存储键列表。
 */
const AUTH_STORAGE_KEYS: readonly string[] = ['access_token', 'tenant_id', 'tenantId'];

/**
 * Cache entry storing a cloned response together with expiry and isolation metadata.
 * @zh 缓存条目结构，保存深拷贝后的响应、过期时间与作用域元信息。
 */
interface CacheEntry {
  response: HttpResponse<unknown>;
  expiry: number;
  urlWithParams: string;
}

/**
 * Computes a deterministic 64-bit hex fingerprint (dual FNV-1a) so raw credentials never appear in cache keys.
 * @zh 计算确定性 64 位十六进制指纹（双路 FNV-1a），避免明文令牌直接存入内存缓存键。
 */
function fingerprint(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5 ^ 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x01000193);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

/**
 * Parses `Cache-Control` directives from HTTP headers into a lower-cased map.
 * @zh 将 HTTP 头中的 `Cache-Control` 指令解析为小写键值表。
 */
function parseCacheControl(headers: HttpHeaders | null | undefined): Map<string, string | true> {
  const directives = new Map<string, string | true>();
  if (!headers) {
    return directives;
  }
  const values = headers.getAll('Cache-Control');
  if (!values) {
    return directives;
  }
  for (const raw of values) {
    for (const part of raw.split(',')) {
      const trimmed = part.trim();
      if (!trimmed) {
        continue;
      }
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx === -1) {
        directives.set(trimmed.toLowerCase(), true);
      } else {
        const key = trimmed.slice(0, eqIdx).trim().toLowerCase();
        const val = trimmed.slice(eqIdx + 1).trim().replace(/^"(.*)"$/, '$1');
        if (key) {
          directives.set(key, val);
        }
      }
    }
  }
  return directives;
}

/**
 * Parses non-negative `max-age` seconds from `Cache-Control` directives, or `null` when absent/invalid.
 * @zh 解析 `Cache-Control` 中的非负 `max-age` 秒数；缺失或非法时返回 `null`。
 */
function parseMaxAgeSeconds(directives: Map<string, string | true>): number | null {
  const raw = directives.get('max-age');
  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) {
    return null;
  }
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

/**
 * Checks whether the `Pragma` header contains `no-cache`.
 * @zh 判断 `Pragma` 头是否包含 `no-cache`。
 */
function hasPragmaNoCache(headers: HttpHeaders | null | undefined): boolean {
  if (!headers) {
    return false;
  }
  const values = headers.getAll('Pragma');
  if (!values) {
    return false;
  }
  return values.some((v) => v.toLowerCase().includes('no-cache'));
}

/**
 * Safely reads a value from browser storage (returns empty string in SSR or restricted contexts).
 * @zh 安全读取浏览器本地存储值（在 SSR 或存储受限场景下返回空串）。
 */
function readStorageSafely(key: string): string {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(key) ?? '';
    }
  } catch {
    // 浏览器隐私模式或禁用存储时忽略
  }
  return '';
}

/**
 * Clones an `ArrayBufferView` (`DataView` or any `TypedArray`) into an independent backing buffer
 * while preserving the original view constructor type.
 * @zh 克隆 `ArrayBufferView`（`DataView` 或各类 `TypedArray`）至独立缓冲区并保留原始视图类型。
 */
function cloneArrayBufferView(view: ArrayBufferView): ArrayBufferView {
  const srcBytes = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
  const copiedBuf = new ArrayBuffer(view.byteLength);
  new Uint8Array(copiedBuf).set(srcBytes);

  if (view instanceof DataView) {
    return new DataView(copiedBuf);
  }
  if (view instanceof Int8Array) {
    return new Int8Array(copiedBuf);
  }
  if (view instanceof Uint8Array) {
    return new Uint8Array(copiedBuf);
  }
  if (view instanceof Uint8ClampedArray) {
    return new Uint8ClampedArray(copiedBuf);
  }
  if (view instanceof Int16Array) {
    return new Int16Array(copiedBuf);
  }
  if (view instanceof Uint16Array) {
    return new Uint16Array(copiedBuf);
  }
  if (view instanceof Int32Array) {
    return new Int32Array(copiedBuf);
  }
  if (view instanceof Uint32Array) {
    return new Uint32Array(copiedBuf);
  }
  if (view instanceof Float32Array) {
    return new Float32Array(copiedBuf);
  }
  if (view instanceof Float64Array) {
    return new Float64Array(copiedBuf);
  }
  if (typeof BigInt64Array !== 'undefined' && view instanceof BigInt64Array) {
    return new BigInt64Array(copiedBuf);
  }
  if (typeof BigUint64Array !== 'undefined' && view instanceof BigUint64Array) {
    return new BigUint64Array(copiedBuf);
  }
  return new Uint8Array(copiedBuf);
}

/**
 * Deep-clones response bodies so callers mutating `res.body` cannot corrupt cached entries.
 * @zh 深拷贝响应体，防止调用方修改 `res.body` 污染共享缓存条目。
 */
function cloneBody(value: unknown, seen = new WeakMap<object, unknown>()): unknown {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (seen.has(value)) {
    return seen.get(value);
  }
  if (value instanceof Date) {
    return new Date(value.getTime());
  }
  if (value instanceof RegExp) {
    return new RegExp(value.source, value.flags);
  }
  if (value instanceof ArrayBuffer) {
    return value.slice(0);
  }
  if (ArrayBuffer.isView(value)) {
    return cloneArrayBufferView(value);
  }
  if (typeof Blob !== 'undefined' && value instanceof Blob) {
    return value.slice(0, value.size, value.type);
  }
  if (value instanceof Map) {
    const cloned = new Map<unknown, unknown>();
    seen.set(value, cloned);
    value.forEach((v: unknown, k: unknown) => cloned.set(cloneBody(k, seen), cloneBody(v, seen)));
    return cloned;
  }
  if (value instanceof Set) {
    const cloned = new Set<unknown>();
    seen.set(value, cloned);
    value.forEach((v: unknown) => cloned.add(cloneBody(v, seen)));
    return cloned;
  }
  if (Array.isArray(value)) {
    const cloned: unknown[] = [];
    seen.set(value, cloned);
    for (let i = 0; i < value.length; i++) {
      cloned[i] = cloneBody(value[i], seen);
    }
    return cloned;
  }
  const cloned: Record<string, unknown> = {};
  seen.set(value, cloned);
  for (const key of Object.keys(value)) {
    cloned[key] = cloneBody((value as Record<string, unknown>)[key], seen);
  }
  return cloned;
}

/**
 * Clones an `HttpResponse` including a deep copy of its body.
 * @zh 克隆 `HttpResponse` 及其深拷贝响应体。
 */
function cloneHttpResponse(response: HttpResponse<unknown>): HttpResponse<unknown> {
  return response.clone({ body: cloneBody(response.body) });
}

/**
 * Injectable Angular service `CacheInterceptor` managing cache interceptor state and operations in `src/net/http/interceptors`.
 * @zh 可注入的 Angular 服务 `CacheInterceptor`，管理 `src/net/http/interceptors` 中的缓存拦截器状态与业务操作。
 */
@Injectable({
  providedIn: 'root'
})
export class CacheInterceptor implements HttpInterceptor {
  /**
   * Property `cache` (`Map<string, CacheEntry>`) storing cache.
   * @zh 属性 `cache`（类型：`Map<string, CacheEntry>`），用于存储或配置缓存。
   */
  private cache = new Map<string, CacheEntry>();
  /**
   * Property `maxEntries` (`200`) storing max entries (default: `200`).
   * @zh 属性 `maxEntries`（类型：`200`），用于存储或配置最大值条目集合（默认值：`200`）。
   */
  private readonly maxEntries = 200;
  /**
   * Property `ttlMs` (`number`) storing ttl ms (default: `5 * 60 * 1000`).
   * @zh 属性 `ttlMs`（类型：`number`），用于存储或配置ttl毫秒（默认值：`5 * 60 * 1000`）。
   */
  private readonly ttlMs = 5 * 60 * 1000;
  /**
   * Property `lastAuthFingerprint` (`string`) tracking the most recent auth/tenant context.
   * @zh 属性 `lastAuthFingerprint`（类型：`string`），用于追踪最近一次请求的认证/租户上下文指纹。
   */
  private lastAuthFingerprint: string | null = null;
  /**
   * Bumped whenever cached data becomes stale, so a GET already in flight cannot store its old response.
   * @zh 缓存数据变旧时加一；此前已发出、尚未返回的 GET 不得再把旧响应写回缓存。
   */
  private generation = 0;

  /**
   * @param storage - app storage service; applications prefix their keys (e.g. `dotos.access_token`), so the
   *   login identity must be read through it / 应用的存储服务；各应用给存储键配了前缀，登录身份必须经它读取
   */
  constructor(@Optional() private readonly storage?: LocalStorageService) {}

  /**
   * Clears all cached HTTP responses (e.g. on logout, account switch, or tenant switch).
   * @zh 清空全部内存 HTTP 缓存（供登出、切换账号或切换租户时调用）。
   */
  clear(): void {
    this.generation += 1;
    this.cache.clear();
  }

  /**
   * Invalidates cached entries matching a URL prefix, or clears all entries when omitted.
   * @zh 按 URL 前缀失效缓存条目；未指定前缀时清空全部缓存。
   * @param urlPrefix - urlPrefix parameter (`string`) / 链接地址前缀参数（`string`）
   */
  invalidate(urlPrefix?: string): void {
    if (!urlPrefix) {
      this.clear();
      return;
    }
    this.generation += 1;
    for (const [key, entry] of this.cache.entries()) {
      if (entry.urlWithParams.startsWith(urlPrefix)) {
        this.cache.delete(key);
      }
    }
  }

  /**
   * Executes `intercept` to handle intercept.
   * @zh 执行 `intercept`，用于拦截。
   * @param req - req parameter (`HttpRequest<unknown>`) / 请求参数（`HttpRequest<unknown>`）
   * @param next - next parameter (`HttpHandler`) / 下一个参数（`HttpHandler`）
   * @returns Result of type `Observable<HttpEvent<unknown>>` / 类型为 `Observable<HttpEvent<unknown>>` 的返回值
   */
  intercept(
    req: HttpRequest<unknown>,
    next: HttpHandler
  ): Observable<HttpEvent<unknown>> {
    const scopeKey = this.buildScopeKey(req);
    const method = req.method.toUpperCase();

    // 写请求（POST/PUT/PATCH/DELETE 等）让全部缓存失效（同一份数据可能按不同语言各缓存了一份），响应返回后再失效一次
    if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
      this.clear();
      return next.handle(req).pipe(
        tap({
          next: (event) => {
            if (event instanceof HttpResponse) {
              this.clear();
            }
          },
          error: () => {
            this.clear();
          },
        })
      );
    }

    if (method !== 'GET') {
      return next.handle(req);
    }

    const reqDirectives = parseCacheControl(req.headers);
    const reqNoStore = reqDirectives.has('no-store');
    const reqMaxAge = parseMaxAgeSeconds(reqDirectives);
    const skipLookup = reqNoStore
      || reqDirectives.has('no-cache')
      || reqMaxAge === 0
      || hasPragmaNoCache(req.headers);

    const cacheKey = `${scopeKey}|${req.responseType}|${req.urlWithParams}`;
    if (!skipLookup) {
      const cachedResponse = this.getFromCache(cacheKey);
      if (cachedResponse) {
        return of(cloneHttpResponse(cachedResponse));
      }
    }

    const generation = this.generation;
    return next.handle(req).pipe(
      tap((event) => {
        if (event instanceof HttpResponse) {
          if (generation !== this.generation) {
            return;
          }
          if (reqNoStore) {
            this.cache.delete(cacheKey);
            return;
          }
          const ttl = this.resolveCacheTtl(req, event, reqMaxAge);
          if (ttl !== null && ttl > 0) {
            this.setInCache(cacheKey, event, req.urlWithParams, ttl);
          } else {
            this.cache.delete(cacheKey);
          }
        }
      })
    );
  }

  /**
   * Computes an auth/tenant/locale isolation key and flushes stale entries on identity changes.
   * @zh 计算认证/租户/语言隔离键，并在检测到登录身份变化时清空旧用户残留缓存。
   */
  private buildScopeKey(req: HttpRequest<unknown>): string {
    const headerParts: string[] = [];
    for (const name of ISOLATION_HEADERS) {
      const val = req.headers.get(name);
      if (val !== null && val !== '') {
        headerParts.push(`${name.toLowerCase()}=${val}`);
      }
    }

    const storageParts: string[] = [];
    for (const key of AUTH_STORAGE_KEYS) {
      const val = this.storage?.get<unknown>(key) ?? readStorageSafely(key);
      if (val && val !== 'null' && val !== 'undefined') {
        storageParts.push(`${key}=${String(val)}`);
      }
    }

    const authRaw = [
      req.headers.get('Authorization') ?? '',
      ...storageParts,
    ].join('|');
    const authFp = fingerprint(authRaw);

    // 同一 SPA 会话切换账号/登出时自动清空前一位用户的全部内存缓存
    if (this.lastAuthFingerprint !== null && this.lastAuthFingerprint !== authFp) {
      this.clear();
    }
    this.lastAuthFingerprint = authFp;

    const scopeRaw = [
      `auth=${authFp}`,
      `cred=${req.withCredentials ? '1' : '0'}`,
      ...headerParts,
    ].join('\n');
    return fingerprint(scopeRaw);
  }

  /**
   * Determines whether a response may be cached and returns its effective TTL in milliseconds.
   * @zh 判断响应是否允许缓存，并返回有效缓存时长（毫秒）；不可缓存时返回 `null`。
   */
  private resolveCacheTtl(
    req: HttpRequest<unknown>,
    response: HttpResponse<unknown>,
    reqMaxAgeSec: number | null
  ): number | null {
    if (response.status < 200 || response.status >= 300) {
      return null;
    }
    const resDirectives = parseCacheControl(response.headers);
    if (
      resDirectives.has('no-store')
      || resDirectives.has('no-cache')
      || resDirectives.has('private')
      || resDirectives.has('must-revalidate')
      || hasPragmaNoCache(response.headers)
    ) {
      return null;
    }
    if (response.headers?.has('Set-Cookie')) {
      return null;
    }
    const vary = response.headers?.get('Vary');
    if (vary && vary.split(',').some((v) => v.trim() === '*')) {
      return null;
    }
    // 携带 Cookie 凭据的请求前端无法感知会话切换，除非服务端显式声明 Cache-Control: public
    if (req.withCredentials && !resDirectives.has('public')) {
      return null;
    }

    const resMaxAgeSec = parseMaxAgeSeconds(resDirectives);
    if (resMaxAgeSec === 0) {
      return null;
    }

    let ttl = this.ttlMs;
    if (resMaxAgeSec !== null) {
      ttl = Math.min(ttl, resMaxAgeSec * 1000);
    }
    if (reqMaxAgeSec !== null) {
      ttl = Math.min(ttl, reqMaxAgeSec * 1000);
    }
    return ttl > 0 ? ttl : null;
  }

  /**
   * Executes `getFromCache` to handle get from cache.
   * @zh 执行 `getFromCache`，用于获取从缓存。
   * @param cacheKey - cacheKey parameter (`string`) / 缓存键参数（`string`）
   * @returns Result of type `HttpResponse<unknown>` / 类型为 `HttpResponse<unknown>` 的返回值
   */
  private getFromCache(cacheKey: string): HttpResponse<unknown> | undefined {
    const entry = this.cache.get(cacheKey);
    if (!entry) {
      return undefined;
    }
    if (Date.now() > entry.expiry) {
      this.cache.delete(cacheKey);
      return undefined;
    }
    return entry.response;
  }

  /**
   * Executes `setInCache` to handle set in cache.
   * @zh 执行 `setInCache`，用于集合在缓存。
   * @param cacheKey - cacheKey parameter (`string`) / 缓存键参数（`string`）
   * @param response - response parameter (`HttpResponse<unknown>`) / 响应参数（`HttpResponse<unknown>`）
   * @param urlWithParams - urlWithParams parameter (`string`) / 请求地址参数（`string`）
   * @param ttlMs - ttlMs parameter (`number`) / 过期毫秒数参数（`number`）
   */
  private setInCache(
    cacheKey: string,
    response: HttpResponse<unknown>,
    urlWithParams: string,
    ttlMs: number
  ): void {
    if (!this.cache.has(cacheKey) && this.cache.size >= this.maxEntries) {
      const first = this.cache.keys().next();
      if (!first.done) {
        this.cache.delete(first.value);
      }
    }
    this.cache.set(cacheKey, {
      response: cloneHttpResponse(response),
      expiry: Date.now() + ttlMs,
      urlWithParams,
    });
  }
}

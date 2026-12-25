/**
 * @fileoverview Module `src/common/icon/font-loader.service.ts` providing font loader service definitions and implementation.
 * @zh 模块文件 `src/common/icon/font-loader.service.ts`，提供字体加载器服务相关的定义与实现。
 */

import { Injectable, Inject } from '@angular/core';
import { TranslateService } from '@dotos1/dui/translator';

/**
 * Validates a web-font URL, rejecting control characters, protocol-relative URLs,
 * and executable/unsafe schemes.
 * @zh 校验自定义字体 URL，拒绝控制字符、协议相对 URL 及危险协议。
 */
function isSafeFontUrl(rawUrl: string): boolean {
  if (typeof rawUrl !== 'string') {
    return false;
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return false;
  }
  for (let i = 0; i < trimmed.length; i++) {
    const code = trimmed.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return false;
    }
  }
  if (trimmed.startsWith('//') || trimmed.includes('\\')) {
    return false;
  }
  const schemeMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(trimmed);
  if (schemeMatch) {
    const scheme = schemeMatch[1].toLowerCase();
    return scheme === 'http' || scheme === 'https';
  }
  return true;
}

/**
 * Injectable Angular service `FontLoaderService` managing font loader service state and operations in `src/common/icon`.
 * @zh 可注入的 Angular 服务 `FontLoaderService`，管理 `src/common/icon` 中的字体加载器服务状态与业务操作。
 */
@Injectable({
  providedIn: 'root'
})
export class FontLoaderService {
  /**
   * Property `fontSet` (`Set<string>`) storing font set (default: `new Set<string>()`).
   * @zh 已加载过的字体名称集合，避免重复加载。
   */
  public fontSet: Set<string> = new Set<string>();

  /**
   * Deduplicated cache of in-flight and completed `FontFace` load promises keyed by name/URL/weight.
   * @zh 按字体名称/URL/字重去重缓存正在加载及已加载完成的 `FontFace` Promise。
   */
  private readonly fontCache: Map<string, Promise<FontFace>> = new Map<string, Promise<FontFace>>();

  /**
   * Creates an instance of `FontLoaderService` and initializes its dependencies and internal state.
   * @zh 创建 `FontLoaderService` 实例，并初始化其依赖项与内部状态。
   * @param translate - Injected or initial translate (`TranslateService`) / 注入或传入的翻译（`TranslateService`）
   * @param _apiBase - Injected or initial api base (`string`) / 注入或传入的API接口基础（`string`）
   */
  constructor(
    protected translate: TranslateService,
    @Inject('apiBase') private _apiBase: string) {
  }

  /**
   * Loads a custom web font (via the `FontFace` API) by name/URL/weight, deduplicating by
   * `(name, url, weight)` and only adding to `document.fonts` after loading succeeds.
   * @zh 通过 `FontFace` API 按名称/URL/字重加载自定义 Web 字体，按 `(name, url, weight)` 去重缓存，
   * 且仅在加载成功后写入 `document.fonts` 与缓存（加载失败时移除缓存以允许重试）。
   */
  loadFonts(name: string, url: string, weight: number): Promise<FontFace | void> {
    const normalizedName = typeof name === 'string' ? name.trim() : '';
    const normalizedUrl = typeof url === 'string' ? url.trim() : '';
    if (!normalizedName || !isSafeFontUrl(normalizedUrl)) {
      return Promise.reject(new Error('Invalid font name or unsafe font URL'));
    }
    if (typeof FontFace === 'undefined' || typeof document === 'undefined' || !document.fonts) {
      return Promise.resolve();
    }

    const weightStr = String(weight);
    const cacheKey = `${normalizedName}\0${normalizedUrl}\0${weightStr}`;
    const cached = this.fontCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    const fontFace = new FontFace(normalizedName, `url(${JSON.stringify(normalizedUrl)})`, {
      style: 'normal',
      weight: weightStr
    });
    const loadPromise = fontFace.load().then(
      (loadedFace) => {
        document.fonts.add(loadedFace);
        this.fontSet.add(normalizedName);
        return loadedFace;
      },
      (err) => {
        this.fontCache.delete(cacheKey);
        throw err;
      }
    );
    this.fontCache.set(cacheKey, loadPromise);
    return loadPromise;
  }
}

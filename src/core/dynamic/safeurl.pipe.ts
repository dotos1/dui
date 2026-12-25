/**
 * @fileoverview Module `src/core/dynamic/safeurl.pipe.ts` providing safeurl pipe definitions and implementation.
 * @zh 模块文件 `src/core/dynamic/safeurl.pipe.ts`，提供safeurl管道相关的定义与实现。
 */

import { Pipe, PipeTransform } from '@angular/core';
import { DomSanitizer, SafeHtml, SafeResourceUrl, SafeStyle, SafeUrl } from '@angular/platform-browser';
import { isScriptUrl, sanitizeHtmlString } from '@dotos1/dui/base';

const URL_SCHEME_RE = /^([a-zA-Z][a-zA-Z0-9+.-]*):/;
const PROTOCOL_RELATIVE_PREFIX_RE = /^[/\\]{2}/;
const HTTP_HTTPS_URL_RE = /^https?:\/\/[^/\s]/i;
const BLOB_URL_RE = /^blob:(?:https?:\/\/[^/\s]+|null)\/\S+$/i;
const CSS_COMMENT_RE = /\/\*[\s\S]*?\*\//g;
const CSS_ESCAPE_RE = /\\([0-9a-fA-F]{1,6})\s?|\\([^\r\n\f0-9a-fA-F])/g;
const UNSAFE_CSS_PATTERN_RE =
  /(?:expression\s*\(|javascript\s*:|vbscript\s*:|@import\b|-moz-binding\b|behavior\s*:|(?:^|[^a-z0-9_-])(?:(?:-webkit-)?image-set|src)\s*\()/i;
const CSS_URL_OPEN_RE = /(?:^|[^a-z0-9_-])url\s*\(/gi;
const CSS_URL_CLOSED_RE =
  /(?:^|[^a-z0-9_-])url\s*\(\s*(?:"([^"\\]*(?:\\.[^"\\]*)*)"|'([^'\\]*(?:\\.[^'\\]*)*)'|([^'"()\s][^()]*?))\s*\)/gi;

/**
 * Checks whether a string contains ASCII control characters (0x00-0x1F or 0x7F).
 * @zh 检查字符串是否包含 ASCII 控制字符（0x00-0x1F 或 0x7F）。
 * @param text - text parameter (`string`) / 文本参数（`string`）
 * @returns Result of type `boolean` / 类型为 `boolean` 的返回值
 */
function hasAsciiControlChar(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

/**
 * Checks whether a CSS style string contains disallowed control characters (allowing normal whitespace `\t`, `\n`, `\f`, `\r`).
 * @zh 检查 CSS 样式字符串是否包含非法控制字符（允许常规空白 `\t`、`\n`、`\f`、`\r`）。
 * @param text - text parameter (`string`) / 样式文本参数（`string`）
 * @returns Result of type `boolean` / 类型为 `boolean` 的返回值
 */
function hasDisallowedStyleControlChar(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code === 0x09 || code === 0x0a || code === 0x0c || code === 0x0d) {
      continue;
    }
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

/**
 * Decodes CSS escape sequences and strips comments so dangerous style payloads cannot evade inspection; returns `null` on unclosed comments.
 * @zh 解码 CSS 反斜杠转义并去除注释，防止样式注入载荷通过混淆绕过检查；若存在未闭合注释则返回 `null`。
 * @param style - style parameter (`string`) / 样式字符串参数（`string`）
 * @returns Result of type `string` / 类型为 `string` 的返回值
 */
function normalizeCssForCheck(style: string): string | null {
  const withoutComments = style.replace(CSS_COMMENT_RE, '');
  if (withoutComments.includes('/*')) {
    return null;
  }
  return withoutComments.replace(CSS_ESCAPE_RE, (_m: string, hex: string, ch: string) => {
    if (hex) {
      const code = parseInt(hex, 16);
      if (Number.isFinite(code) && code > 0 && code <= 0x10ffff) {
        return String.fromCodePoint(code);
      }
      return '';
    }
    return ch || '';
  });
}

/**
 * Validates a URL against a strict protocol allowlist (relative paths, `http:`, `https:`, and explicitly allowed `blob:`).
 * @zh 按严格协议白名单校验 URL（仅允许相对路径、`http:`、`https:` 及显式允许的 `blob:`）。
 * @param rawUrl - rawUrl parameter (`string`) / 原始 URL 参数（`string`）
 * @param allowBlob - allowBlob parameter (`boolean`) / 是否显式允许 `blob:` 协议参数（`boolean`）
 * @returns Result of type `boolean` / 类型为 `boolean` 的返回值
 */
export function isAllowedSafeUrl(rawUrl: string, allowBlob = false): boolean {
  if (hasAsciiControlChar(rawUrl)) {
    return false;
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return true;
  }
  if (isScriptUrl(trimmed)) {
    return false;
  }
  // 禁止任何 / 与 \ 组合开头的协议相对路径（如 //host、/\host、\/host、\\host）及反斜杠开头路径
  if (PROTOCOL_RELATIVE_PREFIX_RE.test(trimmed) || trimmed.startsWith('\\')) {
    return false;
  }
  // 明确的相对路径：单斜杠根相对、点相对、查询串或片段
  if (
    trimmed.startsWith('/')
    || trimmed.startsWith('./')
    || trimmed.startsWith('../')
    || trimmed.startsWith('?')
    || trimmed.startsWith('#')
  ) {
    return true;
  }
  const schemeMatch = URL_SCHEME_RE.exec(trimmed);
  if (!schemeMatch) {
    // 无协议前缀时仅允许不含冒号在首个分隔符之前的相对路径
    const firstSep = trimmed.search(/[/?#]/);
    const head = firstSep === -1 ? trimmed : trimmed.slice(0, firstSep);
    return !head.includes(':');
  }
  const scheme = schemeMatch[1].toLowerCase();
  if (scheme === 'http' || scheme === 'https') {
    return HTTP_HTTPS_URL_RE.test(trimmed);
  }
  if (scheme === 'blob') {
    return allowBlob && BLOB_URL_RE.test(trimmed);
  }
  return false;
}

/**
 * Checks whether an inline CSS style string is free of script execution and disallowed `url(...)` protocols.
 * @zh 校验内联 CSS 样式字符串是否不含脚本执行构造与非法 `url(...)` 协议。
 * @param rawStyle - rawStyle parameter (`string`) / 原始样式字符串参数（`string`）
 * @param allowBlob - allowBlob parameter (`boolean`) / 是否显式允许 `blob:` 协议参数（`boolean`）
 * @returns Result of type `boolean` / 类型为 `boolean` 的返回值
 */
function isSafeInlineStyle(rawStyle: string, allowBlob = false): boolean {
  if (hasDisallowedStyleControlChar(rawStyle)) {
    return false;
  }
  const normalized = normalizeCssForCheck(rawStyle);
  if (normalized === null) {
    return false;
  }
  if (UNSAFE_CSS_PATTERN_RE.test(normalized)) {
    return false;
  }
  // Fail-closed：每一个 url( 都必须完整闭合且通过严格 URL 白名单，防止未闭合 EOF 补全绕过
  CSS_URL_OPEN_RE.lastIndex = 0;
  let openCount = 0;
  while (CSS_URL_OPEN_RE.exec(normalized) !== null) {
    openCount++;
  }
  if (openCount === 0) {
    return true;
  }
  CSS_URL_CLOSED_RE.lastIndex = 0;
  let matchedCount = 0;
  let match: RegExpExecArray | null = CSS_URL_CLOSED_RE.exec(normalized);
  while (match !== null) {
    matchedCount++;
    const rawCandidate = match[1] ?? match[2] ?? match[3] ?? '';
    const candidate = rawCandidate.trim();
    if (!isAllowedSafeUrl(candidate, allowBlob)) {
      return false;
    }
    match = CSS_URL_CLOSED_RE.exec(normalized);
  }
  return matchedCount === openCount;
}

/**
 * Angular pipe `SafeurlPipe` (name: 'safeurl') transforming values for safeurl pipe display in templates.
 * @zh Angular 管道 `SafeurlPipe`（name: 'safeurl'），在模板中转换数据以用于Safeurl管道展示。
 */
@Pipe({
  name: 'safeurl',
  standalone: false
})
export class SafeurlPipe implements PipeTransform {
  /**
   * Creates an instance of `SafeurlPipe` and initializes its dependencies and internal state.
   * @zh 创建 `SafeurlPipe` 实例，并初始化其依赖项与内部状态。
   * @param sanitizer - Injected or initial sanitizer (`DomSanitizer`) / 注入或传入的安全清理器（`DomSanitizer`）
   */
  constructor(protected sanitizer: DomSanitizer) { }
  /**
   * Executes `transform` to handle transform.
   * @zh 执行 `transform`，用于转换。
   * @param value - value parameter (`string`) / 值参数（`string`）
   * @param type - type parameter (`string`) / 类型参数（`string`）
   * @param allowBlob - allowBlob parameter (`boolean`) / 是否显式允许 `blob:` 协议参数（`boolean`）
   * @returns Result of type `SafeStyle | SafeResourceUrl | SafeHtml | SafeUrl` / 类型为 `SafeStyle | SafeResourceUrl | SafeHtml | SafeUrl` 的返回值
   */
  public transform(
    value: string | null | undefined,
    type: string,
    allowBlob = false,
  ): SafeHtml | SafeStyle | SafeUrl | SafeResourceUrl {
    const raw = value == null ? '' : String(value);
    switch (type) {
      case 'html':
        return this.sanitizer.bypassSecurityTrustHtml(sanitizeHtmlString(raw));
      case 'style':
        if (!isSafeInlineStyle(raw, allowBlob)) {
          return this.sanitizer.bypassSecurityTrustStyle('');
        }
        return this.sanitizer.bypassSecurityTrustStyle(raw);
      case 'url': {
        const trimmed = raw.trim();
        if (!trimmed) {
          return this.sanitizer.bypassSecurityTrustUrl('');
        }
        if (!isAllowedSafeUrl(raw, allowBlob)) {
          return this.sanitizer.bypassSecurityTrustUrl('about:blank');
        }
        return this.sanitizer.bypassSecurityTrustUrl(trimmed);
      }
      case 'resourceUrl': {
        const trimmed = raw.trim();
        if (!trimmed) {
          return this.sanitizer.bypassSecurityTrustResourceUrl('about:blank');
        }
        if (!isAllowedSafeUrl(raw, allowBlob)) {
          return this.sanitizer.bypassSecurityTrustResourceUrl('about:blank');
        }
        return this.sanitizer.bypassSecurityTrustResourceUrl(trimmed);
      }
      default:
        throw new Error(`Invalid safe type specified: ${type}`);
    }
  }
}

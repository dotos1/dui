/**
 * @fileoverview Module `src/common/print/print-sanitize.w5b1-d3.ts` providing shared print HTML/CSS/URL sanitization helpers.
 * @zh 模块文件 `src/common/print/print-sanitize.w5b1-d3.ts`，提供打印模块共用的 HTML、CSS 与样式表 URL 净化辅助函数。
 */

import { isScriptUrl } from '@dotos1/dui/base';

/**
 * Checks whether a string contains ASCII control characters.
 * @zh 检查字符串是否包含 ASCII 控制字符。
 * @param value - Input string to inspect (`string`) / 待检查的字符串（`string`）
 * @returns Result of type `boolean` / 类型为 `boolean` 的返回值
 */
function hasControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

/**
 * Escapes HTML special characters for safe interpolation in text nodes and quoted attributes.
 * @zh 转义 HTML 特殊字符，确保安全插入文本节点或带引号的属性值。
 * @param value - Raw text value (`string`) / 原始文本值（`string`）
 * @returns Result of type `string` / 类型为 `string` 的返回值
 */
export function escapeHtml(value: string | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Escapes raw CSS text so it cannot prematurely close a `<style>` element via `</style>`.
 * @zh 转义原始 CSS 文本，防止通过 `</style>` 提前闭合 `<style>` 标签。
 * @param css - Raw CSS text (`string`) / 原始 CSS 文本（`string`）
 * @returns Result of type `string` / 类型为 `string` 的返回值
 */
export function escapeStyleContent(css: string | null | undefined): string {
  if (!css) {
    return '';
  }
  return String(css).replace(/<\//g, '<\\/');
}

/**
 * Validates a stylesheet URL, allowing only relative paths or `http:`/`https:` URLs without control characters.
 * @zh 校验样式表 URL，仅允许不含控制字符的相对路径或 `http:`/`https:` 协议地址。
 * @param rawUrl - Candidate stylesheet URL (`string`) / 待校验的样式表 URL（`string`）
 * @returns Result of type `string` / 类型为 `string` 的返回值
 */
export function sanitizeStylesheetUrl(rawUrl: string | null | undefined): string | null {
  if (rawUrl == null) {
    return null;
  }
  const trimmed = String(rawUrl).trim();
  if (!trimmed || hasControlChar(trimmed)) {
    return null;
  }
  if (isScriptUrl(trimmed) || trimmed.startsWith('//') || trimmed.startsWith('\\')) {
    return null;
  }
  const schemePrefix = trimmed.split(/[/?#]/, 1)[0];
  if (schemePrefix.includes(':')) {
    if (!/^https?:\/\//i.test(trimmed)) {
      return null;
    }
  }
  return trimmed;
}

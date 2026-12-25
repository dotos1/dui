/**
 * @fileoverview Module `src/core/cookie/cookie-serializer.ts` providing cookie serializer definitions and implementation.
 * @zh 模块文件 `src/core/cookie/cookie-serializer.ts`，提供Cookieserializer相关的定义与实现。
 */

import { Cookie } from './cookie';

const CONTROL_CHAR_RE = /[\x00-\x1f\x7f]/;
const INVALID_COOKIE_KEY_RE = /[\x00-\x20\x7f;=,]/;
const INVALID_ATTR_VALUE_RE = /[\x00-\x1f\x7f;]/;
const ALLOWED_SAME_SITE = new Set(['Strict', 'Lax', 'None']);

/**
 * Class `CookieSerializer` encapsulating cookie serializer data structures and logic in `src/core/cookie`.
 * @dynamic

 * @zh 类 `CookieSerializer`，封装 `src/core/cookie` 中的CookieSerializer数据结构与处理逻辑。
 */
export class CookieSerializer {

	/**
	 * Safely decodes a URI-encoded cookie token, falling back to the raw string on malformed escapes.
	 * @zh 安全解码经过 URI 编码的 Cookie 键值，非法转义序列时回退原始字符串。
	 * @param raw - Raw string to decode (`string`) / 待解码的原始字符串（`string`）
	 * @returns Decoded string (`string`) / 解码后的字符串（`string`）
	 */
	private static safeDecode(raw: string): string {
		try {
			return decodeURIComponent(raw);
		} catch {
			return raw;
		}
	}

	/**
	 * Executes `serializeCookie` to handle serialize cookie.
	 * @zh 执行 `serializeCookie`，用于序列化Cookie。
	 * @param cookie - cookie parameter (`Cookie`) / Cookie参数（`Cookie`）
	 * @returns Result of type `string` / 类型为 `string` 的返回值
	 */
	public static serializeCookie(cookie: Cookie): string {
		if (!cookie || typeof cookie.key !== 'string' || cookie.key.length === 0 || INVALID_COOKIE_KEY_RE.test(cookie.key)) {
			throw new Error('CookieSerializer: invalid cookie key');
		}
		const rawValue = cookie.value === undefined || cookie.value === null ? '' : String(cookie.value);
		if (CONTROL_CHAR_RE.test(rawValue)) {
			throw new Error('CookieSerializer: invalid cookie value');
		}

		let result = encodeURIComponent(cookie.key) + '=' + encodeURIComponent(rawValue);
		if (cookie.expires !== undefined && cookie.expires !== null && cookie.expires !== '') {
			let expires: string;
			if (cookie.expires instanceof Date) {
				if (Number.isNaN(cookie.expires.getTime())) {
					throw new Error('CookieSerializer: invalid expires Date');
				}
				expires = cookie.expires.toUTCString();
			} else {
				expires = String(cookie.expires);
				if (INVALID_ATTR_VALUE_RE.test(expires)) {
					throw new Error('CookieSerializer: invalid expires attribute');
				}
			}
			result += '; expires=' + expires;
		}
		if (cookie.maxAge !== undefined && cookie.maxAge !== null) {
			if (typeof cookie.maxAge !== 'number' || !Number.isFinite(cookie.maxAge)) {
				throw new Error('CookieSerializer: invalid maxAge attribute');
			}
			result += '; max-age=' + Math.floor(cookie.maxAge);
		}
		const path = cookie.path ? String(cookie.path) : '/';
		if (INVALID_ATTR_VALUE_RE.test(path)) {
			throw new Error('CookieSerializer: invalid path attribute');
		}
		result += '; path=' + path;
		if (cookie.domain) {
			const domain = String(cookie.domain);
			if (INVALID_ATTR_VALUE_RE.test(domain)) {
				throw new Error('CookieSerializer: invalid domain attribute');
			}
			result += '; domain=' + domain;
		}
		if (cookie.sameSite) {
			if (!ALLOWED_SAME_SITE.has(cookie.sameSite)) {
				throw new Error('CookieSerializer: invalid sameSite attribute');
			}
			result += '; samesite=' + cookie.sameSite;
		}
		if (cookie.secure) {
			result += '; secure';
		}
		return result + ';';
	}

	/**
	 * Executes `serializeCookieArray` to handle serialize cookie array.
	 * @zh 执行 `serializeCookieArray`，用于序列化Cookie数组。
	 * @param cookies - cookies parameter (`Cookie[]`) / Cookie参数（`Cookie[]`）
	 * @returns Result of type `string` / 类型为 `string` 的返回值
	 */
	public static serializeCookieArray(cookies: Cookie[]): string {
		let cookiesString: string = '';
		for (const cookie of cookies) {
			const i: number = cookies.indexOf(cookie);
			if (i === 0) {
				cookiesString += CookieSerializer.serializeCookie(cookie);
			} else {
				cookiesString += ' ' + CookieSerializer.serializeCookie(cookie);
			}
		}
		return cookiesString;
	}


	/**
	 * Executes `deserializeCookie` to handle deserialize cookie.
	 * @zh 执行 `deserializeCookie`，用于反序列化Cookie。
	 * @param cookie - cookie parameter (`string`) / Cookie参数（`string`）
	 * @returns Result of type `Cookie` / 类型为 `Cookie` 的返回值
	 */
	public static deserializeCookie(cookie: string): Cookie {
		let cookieString: string = cookie.toString().trim();
		if (cookieString.charAt(cookieString.length - 1) === ';') {
			cookieString = cookieString.substring(0, cookieString.length - 1);
		}
		const eqIdx: number = cookieString.indexOf('=');
		const resultCookie: Cookie = new Cookie();
		if (eqIdx === -1) {
			resultCookie.key = CookieSerializer.safeDecode(cookieString);
			resultCookie.value = '';
			return resultCookie;
		}
		resultCookie.key = CookieSerializer.safeDecode(cookieString.substring(0, eqIdx));
		let rawValue: string = cookieString.substring(eqIdx + 1);
		while (rawValue.length >= 2 && rawValue.startsWith('"') && rawValue.endsWith('"')) {
			rawValue = rawValue.substring(1, rawValue.length - 1);
		}
		resultCookie.value = CookieSerializer.safeDecode(rawValue);
		return resultCookie;
	}

	/**
	 * Executes `deserializeCookieArray` to handle deserialize cookie array.
	 * @zh 执行 `deserializeCookieArray`，用于反序列化Cookie数组。
	 * @param cookies - cookies parameter (`string`) / Cookie参数（`string`）
	 * @returns Result of type `Cookie[]` / 类型为 `Cookie[]` 的返回值
	 */
	public static deserializeCookieArray(cookies: string): Cookie[] {
		if (!cookies || !cookies.trim()) {
			return [];
		}
		const cookiesSpliced: string[] = cookies.split(';');
		const cookiesArray: Cookie[] = [];

		for (const cookieString of cookiesSpliced) {
			if (!cookieString.trim()) {
				continue;
			}
			cookiesArray.push(CookieSerializer.deserializeCookie(cookieString));
		}
		return cookiesArray;
	}
}

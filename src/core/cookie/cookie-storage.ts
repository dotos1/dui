/**
 * @fileoverview Module `src/core/cookie/cookie-storage.ts` providing cookie storage definitions and implementation.
 * @zh 模块文件 `src/core/cookie/cookie-storage.ts`，提供Cookie存储相关的定义与实现。
 */


import { Cookie } from './cookie';
import { CookieSerializer } from './cookie-serializer';

/**
 * Class `CookieStorage` encapsulating cookie storage data structures and logic in `src/core/cookie`.
 * @dynamic

 * @zh 类 `CookieStorage`，封装 `src/core/cookie` 中的Cookie存储数据结构与处理逻辑。
 */
export class CookieStorage {

    /** 当前微任务内有效的解析缓存；null 表示未缓存。 / Parse cache valid within the current microtask; null when empty. */
    private static cache: Cookie[] | null = null;

    /**
     * Executes `isEnabled` to handle is enabled.
     * @zh 执行 `isEnabled`，用于是否为已启用。
     * @returns Result of type `boolean` / 类型为 `boolean` 的返回值
     */
    public static isEnabled(): boolean {
        if (navigator.cookieEnabled === false) {
            return false;
        }
        document.cookie = 'test-cookie';
        return document.cookie.indexOf('test-cookie') >= 0;
    }

	/**
	 * Executes `getCookie` to handle get cookie.
	 * @zh 执行 `getCookie`，用于获取Cookie。
	 * @param cookieKey - cookie key parameter (`string`) / Cookie键参数（`string`）
	 * @returns Result of type `Cookie` / 类型为 `Cookie` 的返回值
	 */
	public static getCookie(cookieKey: string): Cookie | undefined {
          const cookies: Cookie[] = CookieStorage.readCached();
          for (const cookie of cookies) {
              if (cookie.key === cookieKey) {
                  return cookie;
              }
          }
		        return undefined;
  }
  /**
   * Executes `getCookies` to handle get cookies.
   * @zh 执行 `getCookies`，用于获取Cookie。
   * @returns Result of type `Cookie[]` / 类型为 `Cookie[]` 的返回值
   */
  public static getCookies(): Cookie[] {
		return CookieStorage.readCached().slice();
   }

  /**
   * 丢弃解析缓存，下次读取重新读 `document.cookie`。本类的写入会自动调用；绕过本类直接写 `document.cookie` 的代码，写完后调一次。
   * Drops the parse cache so the next read re-reads `document.cookie`. Writes through this class call it automatically; call it after writing `document.cookie` directly.
   */
  public static invalidateCache(): void {
		CookieStorage.cache = null;
  }

  /**
   * 读取并缓存解析结果：变更检测每个周期会读几百次 cookie，每次读 `document.cookie` 并解析开销很大。缓存只活到当前微任务结束，所以
   * 同一同步段内（一轮变更检测）只读一次，而登录、切语言、退出、服务端 Set-Cookie 等发生在其它任务里，下一个任务读到的一定是新值。
   * Reads and caches the parsed cookies. Change detection reads cookies hundreds of times per cycle; the cache lives only until the end of the current microtask, so it is read once per synchronous run and any change made by another task (login, language switch, logout, server Set-Cookie) is seen by the next task.
   * @returns 解析后的 Cookie 数组（内部共享，勿修改） / Parsed cookies (shared, do not mutate)
   */
  private static readCached(): Cookie[] {
		if (CookieStorage.cache === null) {
			CookieStorage.cache = CookieSerializer.deserializeCookieArray(document.cookie);
			CookieStorage.scheduleClear();
		}
		return CookieStorage.cache;
  }

  /**
   * 在当前微任务队列末尾清缓存。必须用 zone.js 打补丁之前的原生 `queueMicrotask`：打过补丁的会在 Angular zone 里登记微任务，
   * 触发 onMicrotaskEmpty → 变更检测 → 又读 cookie → 又登记微任务，形成死循环（实测会卡死页面）。
   * Clears the cache at the end of the current microtask queue. Must use the native `queueMicrotask` saved before zone.js patches it: the patched one registers a microtask inside the Angular zone, which triggers onMicrotaskEmpty, change detection, another cookie read and another microtask, looping forever (observed to freeze the page).
   */
  private static scheduleClear(): void {
		const clear = (): void => { CookieStorage.cache = null; };
		const native: unknown = Reflect.get(globalThis, '__zone_symbol__queueMicrotask');
		if (typeof native === 'function') {
			Reflect.apply(native, globalThis, [clear]);
		} else if (typeof queueMicrotask === 'function') {
			queueMicrotask(clear);
		} else {
			void Promise.resolve().then(clear);
		}
  }
  /**
   * Executes `addCookie` to handle add cookie.
   * @zh 执行 `addCookie`，用于添加Cookie。
   * @param cookie - cookie parameter (`Cookie`) / Cookie参数（`Cookie`）
   */
  public static addCookie(cookie: Cookie): void {
		CookieStorage.cache = null;
		const secure = cookie.secure === true || CookieStorage.isHttpsPage();
		document.cookie = CookieSerializer.serializeCookie(secure ? { ...cookie, secure: true } : cookie);
  }
   /**
    * Executes `addCookies` to handle add cookies.
    * @zh 执行 `addCookies`，用于添加Cookie。
    * @param cookies - cookies parameter (`Cookie[]`) / Cookie参数（`Cookie[]`）
    */
   public static addCookies(cookies: Cookie[]): void {
          for (const cookie of cookies) {
              CookieStorage.addCookie(cookie);
          }
   }
	/**
	 * Executes `removeCookie` to handle remove cookie.
	 * @zh 执行 `removeCookie`，用于移除Cookie。
	 * @param cookieKey - cookie key parameter (`string | Cookie`) / Cookie键参数（`string | Cookie`）
	 */
	public static removeCookie(cookieKey: string | Cookie): void {
		// 删除时 path / domain 必须与写入时一致，否则浏览器不会删掉；传字符串时缺省 path=/
		const target: Cookie = typeof cookieKey === 'string' ? { key: cookieKey, value: '' } : cookieKey;
		const expired: Cookie = {
			key: target.key,
			value: '',
			expires: 'Thu, 01 Jan 1970 00:00:00 UTC',
			path: target.path,
			domain: target.domain
		};
		CookieStorage.cache = null;
		document.cookie = CookieSerializer.serializeCookie(expired);
  }

  /** 当前页面是否 https（决定缺省是否带 Secure）。 */
  public static isHttpsPage(): boolean {
      return typeof location !== 'undefined' && location.protocol === 'https:';
  }

   /**
    * Executes `hasCookie` to handle has cookie.
    * @zh 执行 `hasCookie`，用于是否包含Cookie。
    * @param cookieKey - cookie key parameter (`string | Cookie`) / Cookie键参数（`string | Cookie`）
    * @returns Result of type `boolean` / 类型为 `boolean` 的返回值
    */
   public static hasCookie(cookieKey: string | Cookie): boolean {
      if (cookieKey.constructor === Cookie) {
                return CookieStorage.hasCookie((cookieKey as Cookie).key);
      }
	     for (const cookie of CookieStorage.readCached()) {
				if (cookie.key === cookieKey) {
					return true;
				}
	}
	     return false;
   }
}

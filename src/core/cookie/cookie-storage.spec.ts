import 'zone.js';
import { Cookie } from './cookie';
import { CookieStorage } from './cookie-storage';

describe('CookieStorage 写入选项', () => {
  let written: string[];
  let protocol: string;
  const originalIsHttps = CookieStorage.isHttpsPage;

  beforeEach(() => {
    written = [];
    protocol = 'http:';
    Object.defineProperty(document, 'cookie', {
      configurable: true,
      get: () => '',
      set: (v: string) => { written.push(v); }
    });
    CookieStorage.isHttpsPage = () => protocol === 'https:';
  });

  afterEach(() => {
    CookieStorage.isHttpsPage = originalIsHttps;
    Reflect.deleteProperty(document, 'cookie');
  });

  it('没给 path 时缺省 /', () => {
    CookieStorage.addCookie({ key: 'a', value: '1' });
    expect(written[0]).toContain('a=1');
    expect(written[0]).toContain('path=/');
  });

  it('按传入的 path 写出', () => {
    CookieStorage.addCookie({ key: 'a', value: '1', path: '/app' });
    expect(written[0]).toContain('path=/app');
    expect(written[0]).not.toContain('path=/;');
  });

  it('写出 expires（Date 与字符串）与 max-age', () => {
    const d = new Date(Date.UTC(2030, 0, 2, 3, 4, 5));
    CookieStorage.addCookie({ key: 'a', value: '1', expires: d, maxAge: 3600 });
    expect(written[0]).toContain('expires=' + d.toUTCString());
    expect(written[0]).toContain('max-age=3600');
    CookieStorage.addCookie({ key: 'b', value: '2', expires: 'Wed, 01 Jan 2031 00:00:00 GMT' });
    expect(written[1]).toContain('expires=Wed, 01 Jan 2031 00:00:00 GMT');
  });

  it('https 页面带 Secure，http 页面不带（除非显式要求）', () => {
    protocol = 'https:';
    CookieStorage.addCookie({ key: 'a', value: '1' });
    expect(written[0]).toMatch(/;\s*secure/);
    protocol = 'http:';
    CookieStorage.addCookie({ key: 'b', value: '2' });
    expect(written[1]).not.toMatch(/secure/);
    CookieStorage.addCookie({ key: 'c', value: '3', secure: true });
    expect(written[2]).toMatch(/;\s*secure/);
  });

  it('写出 SameSite', () => {
    CookieStorage.addCookie({ key: 'a', value: '1', sameSite: 'Strict' });
    expect(written[0]).toContain('samesite=Strict');
  });

  it('删除：字符串缺省 path=/，Cookie 对象沿用其 path 与 domain，并已过期', () => {
    CookieStorage.removeCookie('a');
    expect(written[0]).toContain('a=;');
    expect(written[0]).toContain('path=/');
    expect(written[0]).toContain('expires=Thu, 01 Jan 1970');
    const c: Cookie = { key: 'b', value: 'x', path: '/app', domain: 'example.com' };
    CookieStorage.removeCookie(c);
    expect(written[1]).toContain('path=/app');
    expect(written[1]).toContain('domain=example.com');
    expect(written[1]).toContain('expires=Thu, 01 Jan 1970');
  });
});


describe('CookieStorage 读缓存（B26）', () => {
  let raw: string;
  let reads: number;

  beforeEach(() => {
    raw = 'a=1; b=2';
    reads = 0;
    CookieStorage.invalidateCache();
    Object.defineProperty(document, 'cookie', {
      configurable: true,
      get: () => { reads++; return raw; },
      set: (v: string) => { raw = v.split(';')[0]; }
    });
  });

  afterEach(() => {
    CookieStorage.invalidateCache();
    Reflect.deleteProperty(document, 'cookie');
  });

  it('同一同步段内多次读取只读一次 document.cookie', () => {
    for (let i = 0; i < 500; i++) {
      CookieStorage.getCookie('a');
      CookieStorage.hasCookie('b');
      CookieStorage.getCookies();
    }
    expect(reads).toBe(1);
    expect(CookieStorage.getCookie('a')?.value).toBe('1');
  });

  it('下一个任务读到外部改动后的新值', async () => {
    expect(CookieStorage.getCookie('a')?.value).toBe('1');
    raw = 'a=9';
    await Promise.resolve();
    await Promise.resolve();
    expect(CookieStorage.getCookie('a')?.value).toBe('9');
    expect(reads).toBe(2);
  });

  it('经本类写入或删除后同步读到新值', () => {
    expect(CookieStorage.hasCookie('a')).toBe(true);
    CookieStorage.removeCookie('a');
    raw = 'b=2';
    expect(CookieStorage.hasCookie('a')).toBe(false);
    CookieStorage.addCookie({ key: 'c', value: '3' });
    raw = 'b=2; c=3';
    expect(CookieStorage.getCookie('c')?.value).toBe('3');
  });

  it('返回的数组是副本，改它不影响缓存', () => {
    CookieStorage.getCookies().length = 0;
    expect(CookieStorage.getCookies().length).toBe(2);
  });

  it('不在当前 zone 里登记微任务（否则 Angular 变更检测读 cookie 会死循环）', () => {
    let microtasks = 0;
    const zone = Zone.current.fork({
      name: 'b26-probe',
      onScheduleTask: (delegate, current, target, task) => {
        if (task.type === 'microTask') { microtasks++; }
        return delegate.scheduleTask(target, task);
      }
    });
    zone.run(() => {
      CookieStorage.invalidateCache();
      CookieStorage.getCookie('a');
      CookieStorage.getCookie('b');
    });
    expect(microtasks).toBe(0);
  });
});

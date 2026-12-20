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

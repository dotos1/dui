/**
 * @fileoverview Regression tests for CookieSerializer encoding and injection protection (Batch D5: S11-03).
 * @zh CookieSerializer 编码、属性序列化与注入防护回归测试（批次 D5：S11-03）。
 */

import { Cookie } from './cookie';
import { CookieSerializer } from './cookie-serializer';

describe('CookieSerializer (W5B1-D5: S11-03)', () => {
  it('prevents cookie attribute injection via value semicolons and encodes control characters', () => {
    const injected: Cookie = {
      key: 'session_note',
      value: 'ok; secure=false; path=/evil; admin=true',
      secure: true,
      sameSite: 'Strict',
    };

    const serialized = CookieSerializer.serializeCookie(injected);
    // Semicolon in value must be URL-encoded, never emitted raw as cookie attributes
    expect(serialized).toContain('session_note=ok%3B%20secure=false%3B%20path=/evil%3B%20admin=true');
    expect(serialized).toContain('; path=/');
    expect(serialized).toContain('; samesite=Strict');
    expect(serialized).toContain('; secure;');
    expect(serialized.split(/; ?/).filter((part) => /^(path|admin)=/.test(part))).toEqual(['path=/']);

    // 控制字符编码后写入，不影响页面
    expect(CookieSerializer.serializeCookie({ key: 'a', value: 'v1\r\nSet-Cookie: evil=1' })).toContain('a=v1%0D%0ASet-Cookie:%20evil=1;');
  });

  it('rejects invalid cookie keys and attribute values containing semicolons or control chars', () => {
    expect(() => CookieSerializer.serializeCookie({ key: '', value: '1' })).toThrow();
    expect(() => CookieSerializer.serializeCookie({ key: 'bad;key', value: '1' })).toThrow();
    expect(() => CookieSerializer.serializeCookie({ key: 'bad=key', value: '1' })).toThrow();
    expect(() => CookieSerializer.serializeCookie({ key: 'bad\r\nkey', value: '1' })).toThrow();

    expect(() =>
      CookieSerializer.serializeCookie({ key: 'a', value: '1', path: '/app; domain=evil.com' })
    ).toThrow();
    expect(() =>
      CookieSerializer.serializeCookie({ key: 'a', value: '1', domain: 'a.com; path=/' })
    ).toThrow();
    expect(() =>
      CookieSerializer.serializeCookie({ key: 'a', value: '1', expires: 'Thu, 01 Jan 2030 00:00:00 GMT; path=/evil' })
    ).toThrow();
    expect(() =>
      CookieSerializer.serializeCookie({ key: 'a', value: '1', expires: new Date('invalid') })
    ).toThrow();
    expect(() =>
      CookieSerializer.serializeCookie({ key: 'a', value: '1', maxAge: Number.NaN })
    ).toThrow();
    expect(() =>
      CookieSerializer.serializeCookie({
        key: 'a',
        value: '1',
        sameSite: 'Lax; secure' as Cookie['sameSite'],
      })
    ).toThrow();
  });

  it('round-trips encoded values with semicolons/UTF-8 and safely handles unencoded/malformed legacy cookies', () => {
    const original: Cookie = {
      key: 'pref',
      value: 'lang=zh-CN; theme=dark; label=中文',
      path: '/app',
      domain: 'example.com',
      maxAge: 3600,
      sameSite: 'Lax',
      secure: true,
    };
    const serialized = CookieSerializer.serializeCookie(original);
    expect(serialized).toContain('; max-age=3600');
    expect(serialized).toContain('; path=/app');
    expect(serialized).toContain('; domain=example.com');
    expect(serialized).toContain('; samesite=Lax');
    expect(serialized).toContain('; secure;');

    const pairOnly = serialized.split(';')[0];
    const parsed = CookieSerializer.deserializeCookie(pairOnly);
    expect(parsed.key).toBe('pref');
    expect(parsed.value).toBe('lang=zh-CN; theme=dark; label=中文');

    const arrayParsed = CookieSerializer.deserializeCookieArray(`${pairOnly}; plain=100%`);
    expect(arrayParsed.length).toBe(2);
    expect(arrayParsed[0].value).toBe('lang=zh-CN; theme=dark; label=中文');
    expect(arrayParsed[1].key).toBe('plain');
    expect(arrayParsed[1].value).toBe('100%');
    expect(CookieSerializer.deserializeCookieArray('')).toEqual([]);
  });

  it('后端直接读取的普通值（用户名、类型、机构号）写入后与原来逐字相同', () => {
    for (const value of ['zhang.san@dotos.com', '1', '1001-02', 'token:a/b_c~d']) {
      expect(CookieSerializer.serializeCookie({ key: 'user_name', value })).toContain(`user_name=${value};`);
    }
    const encodedTwice = CookieSerializer.serializeCookie({ key: 'org_id', value: encodeURIComponent('机构') }).split(';')[0];
    expect(CookieSerializer.deserializeCookie(encodedTwice).value).toBe(encodeURIComponent('机构'));
  });
});

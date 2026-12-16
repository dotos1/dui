/**
 * @fileoverview 访问令牌本地到期时间（U0-1）：以令牌真实寿命为准，不再按锁屏分钟 / 480 分钟拉长。
 * @zh bap 校验 JWT 的时钟容差改为 60 秒后，本地假到期时间会让刷新页面时把过期令牌当有效。
 */
import { Oauth2Auth } from './oauth2Auth';

function jwt(payload: Record<string, unknown>): string {
  const b = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64').replace(/=+$/, '');
  return `${b({ alg: 'RS256' })}.${b(payload)}.sig`;
}

function make(store: Record<string, string>): Oauth2Auth {
  const self = Object.create(Oauth2Auth.prototype) as Oauth2Auth;
  Object.assign(self, {
    storage: {
      get: (k: string) => store[k] ?? null,
      set: (k: string, v: string) => (store[k] = v),
      remove: (k: string) => delete store[k],
    },
    config: { getSettings: (k: string) => (k === 'security.lockScreenMinutes' ? 480 : undefined) },
    jwtHelperService: {
      getValueFromToken: (t: string, k: string) => JSON.parse(Buffer.from(t.split('.')[1], 'base64').toString())[k],
    },
    authentications: { oauth2: {}, basicAuth: {} },
    setToken: () => undefined,
  });
  return self;
}

describe('Oauth2Auth.storeAccessToken 本地到期时间（U0-1）', () => {
  it('按 expires_in（30 分钟），不再拉长到锁屏 480 分钟', () => {
    const store: Record<string, string> = {};
    const before = Date.now();
    make(store).storeAccessToken(jwt({ exp: Math.floor(before / 1000) + 1800 }), 1800, 'rt');
    const at = Number(store['access_token_expires_in']);
    expect(at).toBeGreaterThanOrEqual(before + 1800 * 1000);
    expect(at).toBeLessThanOrEqual(Date.now() + 1800 * 1000);
    expect(store['refresh_token']).toBe('rt');
  });

  it('没有 expires_in 时取 JWT exp', () => {
    const store: Record<string, string> = {};
    const exp = Math.floor(Date.now() / 1000) + 600;
    make(store).storeAccessToken(jwt({ exp }), Number.NaN);
    expect(Number(store['access_token_expires_in'])).toBe(exp * 1000);
  });

  it('已过期的令牌刷新页面时判为无效（走 refresh_token 换新）', () => {
    const store: Record<string, string> = {};
    const self = make(store);
    self.storeAccessToken(jwt({ exp: Math.floor(Date.now() / 1000) + 1 }), 1);
    store['access_token_expires_in'] = String(Date.now() - 1000);
    expect(self.isValidAccessToken()).toBe(false);
  });
});

/**
 * @fileoverview 刷新令牌失败时不再返回过期旧令牌，并清掉本地令牌。
 */
import { Subject } from 'rxjs';
import { of, throwError } from 'rxjs';
import { Oauth2Auth } from './oauth2Auth';

interface Opts {
  store: Record<string, string>;
  post: () => unknown;
  oauth2RefreshToken?: string | null;
}

function make(o: Opts): { self: Oauth2Auth; events: string[] } {
  const events: string[] = [];
  const subject = new Subject<string>();
  subject.subscribe((e) => events.push(e));
  const self = Object.create(Oauth2Auth.prototype) as Oauth2Auth;
  Object.assign(self, {
    storage: {
      get: (k: string) => o.store[k] ?? null,
      set: (k: string, v: string) => (o.store[k] = v),
      remove: (k: string) => delete o.store[k],
    },
    config: {
      getSettings: (k: string) => (k === 'oauth2' ? { clientId: 'c', secret: 's', implicitFlow: false } : undefined),
    },
    http: { post: o.post },
    discovery: { tokenEndpoint: '/token' },
    jwtHelperService: { getValueFromToken: () => undefined },
    authentications: { oauth2: { refreshToken: o.oauth2RefreshToken ?? null }, basicAuth: {} },
    subject,
  });
  return { self, events };
}

async function settle<T>(p: Promise<T>): Promise<{ ok: boolean; value?: T; error?: { status?: number; message?: string } }> {
  try {
    return { ok: true, value: await p };
  } catch (e) {
    return { ok: false, error: e as { status?: number; message?: string } };
  }
}

const expired = () => String(Date.now() - 60_000);
const fresh = () => String(Date.now() + 600_000);

describe('Oauth2Auth.refreshToken 失败处理', () => {
  it('刷新 401 且访问令牌已过期：清掉本地令牌、返回失败', async () => {
    const store: Record<string, string> = { access_token: 'old', refresh_token: 'rt', access_token_expires_in: expired() };
    const { self, events } = make({ store, post: () => throwError(() => ({ status: 401 })), oauth2RefreshToken: 'rt' });
    const r = await settle(self.refreshToken());
    expect(r.ok).toBe(false);
    expect(r.error).toEqual({ status: 401 });
    expect(store['access_token']).toBeUndefined();
    expect(store['refresh_token']).toBeUndefined();
    expect(store['access_token_expires_in']).toBeUndefined();
    expect(events).toContain('unauthorized');
  });

  it('刷新 401 但访问令牌仍有效：保留会话并成功返回当前令牌', async () => {
    const store: Record<string, string> = { access_token: 'cur', refresh_token: 'rt', access_token_expires_in: fresh() };
    const { self } = make({ store, post: () => throwError(() => ({ status: 400 })), oauth2RefreshToken: 'rt' });
    const r = await settle(self.refreshToken());
    expect(r.ok).toBe(true);
    expect(r.value).toEqual({ access_token: 'cur' });
    expect(store['access_token']).toBe('cur');
    expect(store['refresh_token']).toBeUndefined();
  });

  it('网络错误且访问令牌已过期：清掉本地令牌、返回失败', async () => {
    const store: Record<string, string> = { access_token: 'old', refresh_token: 'rt', access_token_expires_in: expired() };
    const { self } = make({ store, post: () => throwError(() => ({ status: 0 })), oauth2RefreshToken: 'rt' });
    const r = await settle(self.refreshToken());
    expect(r.ok).toBe(false);
    expect(r.error).toEqual({ status: 0 });
    expect(store['access_token']).toBeUndefined();
  });

  it('网络错误但访问令牌仍有效：失败但不清令牌，留给轮询重试', async () => {
    const store: Record<string, string> = { access_token: 'cur', refresh_token: 'rt', access_token_expires_in: fresh() };
    const { self } = make({ store, post: () => throwError(() => ({ status: 503 })), oauth2RefreshToken: 'rt' });
    const r = await settle(self.refreshToken());
    expect(r.ok).toBe(false);
    expect(r.error).toEqual({ status: 503 });
    expect(store['access_token']).toBe('cur');
    expect(store['refresh_token']).toBe('rt');
  });

  it('响应没有 access_token：清掉本地令牌、返回失败', async () => {
    const store: Record<string, string> = { access_token: 'old', refresh_token: 'rt', access_token_expires_in: expired() };
    const { self } = make({ store, post: () => of({}), oauth2RefreshToken: 'rt' });
    const r = await settle(self.refreshToken());
    expect(r.ok).toBe(false);
    expect(r.error?.message).toContain('no access_token');
    expect(store['access_token']).toBeUndefined();
    expect(store['refresh_token']).toBeUndefined();
  });

  it('没有 refresh_token 且访问令牌已过期：清掉并返回失败', async () => {
    const store: Record<string, string> = { access_token: 'old', access_token_expires_in: expired() };
    let calls = 0;
    const post = () => { calls++; return of({}); };
    const { self } = make({ store, post });
    const r = await settle(self.refreshToken());
    expect(r.ok).toBe(false);
    expect(r.error?.message).toContain('No refresh token');
    expect(store['access_token']).toBeUndefined();
    expect(calls).toBe(0);
  });

  it('并发刷新共享同一请求，失败时所有等待者都拿到失败', async () => {
    const store: Record<string, string> = { access_token: 'old', refresh_token: 'rt', access_token_expires_in: expired() };
    let calls = 0;
    const post = () => { calls++; return throwError(() => ({ status: 401 })); };
    const { self } = make({ store, post, oauth2RefreshToken: 'rt' });
    const rs = await Promise.all([settle(self.refreshToken()), settle(self.refreshToken())]);
    expect(rs.map((x) => x.ok)).toEqual([false, false]);
    expect(calls).toBe(1);
  });

  it('刷新成功：存新令牌并返回', async () => {
    const store: Record<string, string> = { access_token: 'old', refresh_token: 'rt', access_token_expires_in: expired() };
    const data = { access_token: 'new', expires_in: 1800, refresh_token: 'rt2' };
    const { self } = make({ store, post: () => of(data), oauth2RefreshToken: 'rt' });
    Object.assign(self, { setToken: () => undefined });
    const r = await settle(self.refreshToken());
    expect(r.ok).toBe(true);
    expect(r.value).toEqual(data);
    expect(store['access_token']).toBe('new');
    expect(store['refresh_token']).toBe('rt2');
  });
});

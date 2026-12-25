/**
 * @fileoverview Regression tests for auth modules and services (Batch D5: S10-02, S10-03, S10-05, S10-08, S10-09).
 * @zh 认证模块与服务回归测试（批次 D5：S10-02、S10-03、S10-05、S10-08、S10-09）。
 */

import { Injector, NgModule, createNgModule } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { CommonAuth } from './CommonAuth';
import { AuthModule } from './auth.module';
import { AuthLoader, AuthStaticLoader } from './auth.loader';
import { AuthService } from './auth.service';
import { LoginGuard } from './login.guard';
import { Oauth2Auth } from './oauth2Auth';
import { JwtHelperService } from './jwt-helper.service';
import { ConfigService } from '@dotos1/dui/core/config';
import { LocalStorageService } from '@dotos1/dui/core/storage';

function createMemoryStorage(): LocalStorageService {
  const data = new Map<string, string>();
  const store = Object.create(LocalStorageService.prototype) as LocalStorageService;
  Object.assign(store, {
    get: (key: string) => (data.has(key) ? data.get(key) ?? null : null),
    set: (key: string, value: string) => {
      data.set(key, value);
    },
    remove: (key: string) => {
      data.delete(key);
    },
  });
  return store;
}

function createMockConfig(initial: Record<string, unknown> = {}): ConfigService {
  const settings: Record<string, unknown> = { ...initial };
  const cfg = Object.create(ConfigService.prototype) as ConfigService;
  Object.assign(cfg, {
    config: settings,
    getSettings: (key?: string) => (key ? settings[key] : settings),
    setSetting: (key: string, value: unknown) => {
      settings[key] = value;
    },
  });
  return cfg;
}

function createMockHttpClient(postFn: () => Observable<unknown>): HttpClient {
  const http = Object.create(HttpClient.prototype) as HttpClient;
  Object.assign(http, { post: postFn });
  return http;
}

function toBase64Url(obj: Record<string, unknown>): string {
  const json = JSON.stringify(obj);
  return Buffer.from(json, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function buildJwt(payload: Record<string, unknown>, header: Record<string, unknown> = { alg: 'RS256', typ: 'JWT' }): string {
  return `${toBase64Url(header)}.${toBase64Url(payload)}.sig123`;
}

async function expectRejection(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (err) {
    return err;
  }
  throw new Error('Expected promise to reject, but it resolved');
}

describe('Auth Batch D5 regressions', () => {
  describe('S10-02: CommonAuth.login & setTicket security', () => {
    function createCommonAuth(postResponseFactory: () => Observable<unknown>) {
      const config = createMockConfig();
      const storage = createMemoryStorage();
      const removedItems: string[] = [];
      const loader = new AuthStaticLoader({
        backend: {
          endpoint: '/api/checklogin',
          logoutApi: '/api/logout',
          registerUrl: '/api/register',
          loginUrl: '/api/login',
          params: [],
        },
        storage: {
          removeItem: (k: string) => removedItems.push(k),
        },
        storageKey: 'currentUser',
        loginRoute: ['login'],
        defaultUrl: '',
      });
      const http = createMockHttpClient(postResponseFactory);
      const auth = new CommonAuth(config, http, loader, storage);
      return { auth, config, storage, http, removedItems };
    }

    it('rejects HTTP 200 business failure {success:false} and writes no ticket', async () => {
      const { auth, storage, config } = createCommonAuth(() =>
        of({ success: false, message: 'SERVER.AUTH.ERROR1' })
      );

      const err = (await expectRejection(auth.login('alice', 'SuperSecret123!', 'LT-1'))) as Record<string, unknown>;
      expect(err['success']).toBe(false);
      expect(err['type']).toBe('unauthorized');
      expect(err['reason']).toBe('SERVER.AUTH.ERROR1');

      expect(auth.isLoggedIn()).toBe(false);
      expect(auth.getTicket()).toBeFalsy();
      expect(storage.get('ticket')).toBeNull();
      expect(config.getSettings('ticket')).toBeFalsy();
      expect(auth.getAuthentication().basicAuth?.password).toBeNull();
    });

    it('never persists plaintext password or Basic Auth string on successful login', async () => {
      const { auth, storage, config } = createCommonAuth(() =>
        of({ success: true, user_id: 'u-100' })
      );

      const result = await auth.login('alice', 'MyPlainPassword!', 'LT-2');

      expect(result).toEqual({ success: true, user_id: 'u-100' });
      expect(auth.isLoggedIn()).toBe(true);
      const storedTicket = storage.get('ticket');
      const configTicket = config.getSettings('ticket');
      const basicEncoded = Buffer.from('alice:MyPlainPassword!', 'binary').toString('base64');

      expect(String(storedTicket)).not.toMatch(/^Basic\s+/i);
      expect(String(storedTicket)).not.toContain(basicEncoded);
      expect(String(storedTicket)).not.toContain('MyPlainPassword!');
      expect(String(configTicket)).not.toMatch(/^Basic\s+/i);
      expect(auth.getAuthentication().basicAuth?.password).toBeNull();
      expect(storage.get('USERNAME')).toBe('alice');
    });

    it('accepts opaque server-issued ticket and blocks direct Basic credential persistence', async () => {
      const { auth, storage } = createCommonAuth(() =>
        of({ success: true, ticket: 'ST-opaque-token-99' })
      );

      await auth.login('bob', 'AnotherSecret!', 'LT-3');
      expect(auth.getTicket()).toBe('ST-opaque-token-99');
      expect(storage.get('ticket')).toBe('ST-opaque-token-99');

      auth.setTicket('Basic Ym9iOkFub3RoZXJTZWNyZXQh');
      expect(auth.getTicket()).toBe('session:bob');
      expect(storage.get('ticket')).toBe('session:bob');
    });

    it('升级前本地存着 Basic 凭据的用户：口令被清掉，登录状态保留', () => {
      const { auth, storage, config } = createCommonAuth(() => of(null));
      storage.set('USERNAME', 'alice');
      storage.set('ticket', 'Basic YWxpY2U6cHdk');
      auth.setConfig();
      expect(storage.get('ticket')).toBe('session:alice');
      expect(config.getSettings('ticket')).toBe('session:alice');
      expect(auth.isLoggedIn()).toBe(true);
    });

    it('已登录时再次登录失败（锁屏输错口令、网络错误）不清掉原会话', async () => {
      const replies: Array<() => Observable<unknown>> = [
        () => of({ success: true }),
        () => of({ success: false, message: 'passwordNoMatch' }),
        () => throwError(() => ({ status: 0 })),
      ];
      const { auth, storage } = createCommonAuth(() => replies.shift()());
      await auth.login('alice', 'p1', 'LT');
      await expectRejection(auth.login('alice', 'bad', 'LT'));
      await expectRejection(auth.login('alice', 'p1', 'LT'));
      expect(storage.get('ticket')).toBe('session:alice');
      expect(auth.isLoggedIn()).toBe(true);
    });
  });

  describe('S10-08: AuthModule.forChild preserves root AuthLoader and forRoot provides LoginGuard', () => {
    it('does not override root AuthLoader in child injector and provides LoginGuard from forRoot', () => {
      const customLoader = new AuthStaticLoader({
        backend: {
          endpoint: '/custom/checklogin',
          logoutApi: '/custom/logout',
          registerUrl: '/custom/register',
          loginUrl: '/custom/login',
          params: [],
        },
        storage: { removeItem: () => {} },
        storageKey: 'customUser',
        loginRoute: ['/custom-login'],
        defaultUrl: '/custom-home',
      });

      const forRootDef = AuthModule.forRoot({
        provide: AuthLoader,
        useFactory: () => customLoader,
      });

      @NgModule({
        imports: [AuthModule.forChild()],
      })
      class LazyFeatureModule {}

      const rootInjector = Injector.create({
        providers: [
          { provide: AuthLoader, useFactory: () => customLoader },
          { provide: Router, useValue: { navigate: () => Promise.resolve(true) } },
          { provide: AuthService, useValue: { getRegistered: () => of({ registered: true }) } },
          LoginGuard,
        ],
      });

      const childRef = createNgModule(LazyFeatureModule, rootInjector);
      const childLoader = childRef.injector.get(AuthLoader);
      expect(childLoader).toBe(customLoader);
      expect(childLoader.backend.loginUrl).toBe('/custom/login');

      const flattenedProviders = (forRootDef.providers ?? []).flat();
      expect(flattenedProviders).toContain(LoginGuard);
      expect(rootInjector.get(LoginGuard)).toBeInstanceOf(LoginGuard);

      childRef.destroy();
    });
  });

  describe('S10-05: AuthService.invalidateSession clears CommonAuth even when oauth2Auth exists', () => {
    it('invalidates both CommonAuth and Oauth2Auth sessions and tolerates uninitialized state', () => {
      const config = createMockConfig({ authType: 'BASIC' });
      const storage = createMemoryStorage();
      storage.set('ticket', 'ST-active-ticket');
      storage.set('access_token', 'tok-1');

      const service = Object.create(AuthService.prototype) as AuthService;
      let oauth2InvalidateCalls = 0;
      const oauth2Invalidate = () => {
        oauth2InvalidateCalls += 1;
        storage.remove('access_token');
      };

      expect(() => service.invalidateSession()).not.toThrow();

      const loader = new AuthStaticLoader({
        backend: {
          endpoint: '/api/checklogin',
          logoutApi: '/api/logout',
          registerUrl: '/api/register',
          loginUrl: '/api/login',
          params: [],
        },
        storage: { removeItem: () => {} },
        storageKey: 'currentUser',
        loginRoute: ['login'],
        defaultUrl: '',
      });
      const commonAuth = new CommonAuth(
        config,
        createMockHttpClient(() => of({})),
        loader,
        storage
      );

      const mockOauth2 = Object.create(Oauth2Auth.prototype) as Oauth2Auth;
      Object.assign(mockOauth2, { invalidateSession: oauth2Invalidate });
      service.oauth2Auth = mockOauth2;
      service.commonAuth = commonAuth;

      expect(commonAuth.isLoggedIn()).toBe(true);
      service.invalidateSession();

      expect(oauth2InvalidateCalls).toBe(1);
      expect(commonAuth.isLoggedIn()).toBe(false);
      expect(commonAuth.getTicket()).toBeNull();
      expect(storage.get('ticket')).toBeNull();
      expect(storage.get('access_token')).toBeNull();
      expect(config.getSettings('ticket')).toBeNull();
    });
  });

  describe('S10-03: Oauth2Auth.processJWTToken nonce, structure, exp, and replay protection', () => {
    function createOauth2() {
      const storage = createMemoryStorage();
      const config = createMockConfig({
        oauth2: {
          host: 'https://auth.example.com',
          clientId: 'app',
          scope: 'openid',
          implicitFlow: false,
        },
      });
      const oauth = new Oauth2Auth(
        config,
        createMockHttpClient(() => of({})),
        storage,
        new JwtHelperService(storage)
      );
      return { oauth, storage };
    }

    it('rejects null===null nonce bypass when no nonce is stored', () => {
      const { oauth } = createOauth2();
      const futureExp = Math.floor(Date.now() / 1000) + 300;
      const forgedJwt = buildJwt({ sub: 'attacker', nonce: null, exp: futureExp });

      expect(oauth.processJWTToken(forgedJwt, 'nonce')).toBeUndefined();
    });

    it('rejects expired JWT, missing exp, and malformed JWT segments', () => {
      const { oauth, storage } = createOauth2();
      storage.set('nonce', 'valid-nonce-123');

      const expiredJwt = buildJwt({ sub: 'u1', nonce: 'valid-nonce-123', exp: Math.floor(Date.now() / 1000) - 10 });
      expect(oauth.processJWTToken(expiredJwt, 'nonce')).toBeUndefined();

      const noExpJwt = buildJwt({ sub: 'u1', nonce: 'valid-nonce-123' });
      expect(oauth.processJWTToken(noExpJwt, 'nonce')).toBeUndefined();

      expect(oauth.processJWTToken('only-two.segments', 'nonce')).toBeUndefined();
      expect(oauth.processJWTToken('hdr.pay.', 'nonce')).toBeUndefined();
      expect(storage.get('nonce')).toBe('valid-nonce-123');
    });

    it('accepts valid JWT once and consumes nonce to block replay', () => {
      const { oauth, storage } = createOauth2();
      storage.set('nonce', 'one-time-nonce-xyz');
      const futureExp = Math.floor(Date.now() / 1000) + 600;
      const validJwt = buildJwt({ sub: 'user-42', nonce: 'one-time-nonce-xyz', exp: futureExp });

      const first = oauth.processJWTToken(validJwt, 'nonce');
      expect(first).toBeDefined();
      expect(first?.payload.sub).toBe('user-42');
      expect(storage.get('nonce')).toBeNull();

      const replay = oauth.processJWTToken(validJwt, 'nonce');
      expect(replay).toBeUndefined();
    });
  });

  describe('S10-09: Oauth2Auth.login error handling with null/undefined error.error', () => {
    function createOauth2WithHttp(postImpl: () => Observable<unknown>) {
      const storage = createMemoryStorage();
      const config = createMockConfig({
        oauth2: {
          host: 'https://auth.example.com',
          clientId: 'app',
          secret: 'sec',
          scope: 'openid',
          implicitFlow: false,
        },
      });
      const http = createMockHttpClient(postImpl);
      const oauth = new Oauth2Auth(
        config,
        http,
        storage,
        new JwtHelperService(storage)
      );
      return { oauth, storage };
    }

    it('rejects cleanly without TypeError when gateway/network error has null error.error', async () => {
      const { oauth } = createOauth2WithHttp(() =>
        throwError(() => ({ status: 502, error: null, message: '502 Bad Gateway' }))
      );

      const err = await expectRejection(oauth.login('u', 'p'));
      expect(err).toEqual({
        type: 'unauthorized',
        reason: '502 Bad Gateway',
      });
    });

    it('rejects with fallback reason when error object is empty', async () => {
      const { oauth } = createOauth2WithHttp(() => throwError(() => ({})));

      const err = await expectRejection(oauth.login('u', 'p'));
      expect(err).toEqual({
        type: 'unauthorized',
        reason: 'Unknown error',
      });
    });

    it('preserves error_description and subject emission for 400/401 OAuth failures', async () => {
      const { oauth } = createOauth2WithHttp(() =>
        throwError(() => ({
          status: 401,
          error: { error_description: 'TWO_FA_REQUIRED' },
          message: 'Unauthorized',
        }))
      );
      const events: unknown[] = [];
      oauth.subject.subscribe((e) => events.push(e));

      const err = await expectRejection(oauth.login('u', 'p'));
      expect(err).toEqual({
        type: 'unauthorized',
        reason: 'TWO_FA_REQUIRED',
      });
      expect(events).toEqual([
        {
          type: 'unauthorized',
          reason: 'TWO_FA_REQUIRED',
        },
      ]);
    });

    it('resolves user metadata and stores access token on legitimate login success', async () => {
      const futureExp = Math.floor(Date.now() / 1000) + 600;
      const accessToken = buildJwt({
        sub: 'u-7',
        userId: 'u-7',
        fullName: 'Jane Doe',
        userName: 'jane',
        exp: futureExp,
      });
      const { oauth, storage } = createOauth2WithHttp(() =>
        of({ access_token: accessToken, expires_in: 600, refresh_token: 'rt-1' })
      );

      const res = (await oauth.login('jane', 'pw')) as Record<string, unknown>;
      expect(res['userId']).toBe('u-7');
      expect(res['fullName']).toBe('Jane Doe');
      expect(res['userName']).toBe('jane');
      expect(storage.get('access_token')).toBe(accessToken);
      expect(storage.get('refresh_token')).toBe('rt-1');
    });
  });
});

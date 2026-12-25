/**
 * @fileoverview Regression tests for CacheInterceptor (Wave 5D Stage 1 Batch dui-u4, Item T3_ts_dui-S15-01).
 * @zh CacheInterceptor 缓存隔离、失效与深拷贝回归测试（Wave 5D Stage 1 Batch dui-u4，缺陷 T3_ts_dui-S15-01）。
 */

import {
  HttpEvent,
  HttpHandler,
  HttpHeaders,
  HttpRequest,
  HttpResponse,
} from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { CacheInterceptor } from './cache.interceptor';

interface MockResponsePayload {
  user: string;
  nested: { roles: string[]; count: number };
}

class CountingHttpHandler implements HttpHandler {
  public calls = 0;
  public lastReq: HttpRequest<unknown> | null = null;
  private responder: (req: HttpRequest<unknown>, callIndex: number) => HttpResponse<unknown>;

  constructor(responder: (req: HttpRequest<unknown>, callIndex: number) => HttpResponse<unknown>) {
    this.responder = responder;
  }

  handle(req: HttpRequest<unknown>): Observable<HttpEvent<unknown>> {
    this.calls += 1;
    this.lastReq = req;
    return of(this.responder(req, this.calls));
  }
}

function execSync(
  interceptor: CacheInterceptor,
  req: HttpRequest<unknown>,
  handler: HttpHandler
): HttpResponse<unknown> {
  let result: HttpResponse<unknown> | undefined;
  interceptor.intercept(req, handler).subscribe((evt) => {
    if (evt instanceof HttpResponse) {
      result = evt;
    }
  });
  if (!result) {
    throw new Error('Expected HttpResponse from interceptor');
  }
  return result;
}

describe('CacheInterceptor (Wave 5D dui-u4 / T3_ts_dui-S15-01)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it('caches identical GET requests under the same identity and returns deep-cloned bodies', () => {
    const interceptor = new CacheInterceptor();
    const handler = new CountingHttpHandler((_req, call) =>
      new HttpResponse<MockResponsePayload>({
        status: 200,
        body: { user: `alice-${call}`, nested: { roles: ['admin'], count: 1 } },
      })
    );
    const req = new HttpRequest('GET', '/api/profile', {
      headers: new HttpHeaders({ Authorization: 'Bearer token-alice', 'X-Tenant-Id': 't1' }),
    });

    const first = execSync(interceptor, req, handler);
    expect(handler.calls).toBe(1);
    const firstBody = first.body as MockResponsePayload;
    expect(firstBody.user).toBe('alice-1');

    // 篡改第一次返回的响应体，不应污染缓存中的后续命中结果
    firstBody.user = 'mutated';
    firstBody.nested.roles.push('super-admin');
    firstBody.nested.count = 999;

    const second = execSync(interceptor, req, handler);
    expect(handler.calls).toBe(1);
    expect(second).not.toBe(first);
    const secondBody = second.body as MockResponsePayload;
    expect(secondBody.user).toBe('alice-1');
    expect(secondBody.nested.roles).toEqual(['admin']);
    expect(secondBody.nested.count).toBe(1);
  });

  it('isolates cache across Authorization, tenant headers, and localStorage access_token switches', () => {
    const interceptor = new CacheInterceptor();
    const handler = new CountingHttpHandler((req, call) =>
      new HttpResponse({
        status: 200,
        body: {
          auth: req.headers.get('Authorization'),
          tenant: req.headers.get('X-Tenant-Id'),
          call,
        },
      })
    );

    const reqUserA = new HttpRequest('GET', '/api/secrets', {
      headers: new HttpHeaders({ Authorization: 'Bearer token-A', 'X-Tenant-Id': 'tenant-1' }),
    });
    const reqUserB = new HttpRequest('GET', '/api/secrets', {
      headers: new HttpHeaders({ Authorization: 'Bearer token-B', 'X-Tenant-Id': 'tenant-1' }),
    });
    const reqTenant2 = new HttpRequest('GET', '/api/secrets', {
      headers: new HttpHeaders({ Authorization: 'Bearer token-B', 'X-Tenant-Id': 'tenant-2' }),
    });

    const resA = execSync(interceptor, reqUserA, handler);
    expect(resA.body).toEqual({ auth: 'Bearer token-A', tenant: 'tenant-1', call: 1 });

    // 切换用户 B 绝不能命中用户 A 的缓存
    const resB = execSync(interceptor, reqUserB, handler);
    expect(resB.body).toEqual({ auth: 'Bearer token-B', tenant: 'tenant-1', call: 2 });

    // 切换租户绝不能命中租户 1 的缓存
    const resT2 = execSync(interceptor, reqTenant2, handler);
    expect(resT2.body).toEqual({ auth: 'Bearer token-B', tenant: 'tenant-2', call: 3 });

    // 切回用户 A 时，由于之前已切换身份，旧用户残留缓存已被自动清空，必须重新拉取
    const resA2 = execSync(interceptor, reqUserA, handler);
    expect(resA2.body).toEqual({ auth: 'Bearer token-A', tenant: 'tenant-1', call: 4 });

    // 通过 localStorage.access_token 切换登录态时同样触发隔离与清空
    window.localStorage.setItem('access_token', 'ls-token-1');
    const plainReq = new HttpRequest('GET', '/api/me');
    const ls1 = execSync(interceptor, plainReq, handler);
    expect((ls1.body as { call: number }).call).toBe(5);
    expect((execSync(interceptor, plainReq, handler).body as { call: number }).call).toBe(5);

    window.localStorage.setItem('access_token', 'ls-token-2');
    const ls2 = execSync(interceptor, plainReq, handler);
    expect((ls2.body as { call: number }).call).toBe(6);
  });

  it('respects request and response Cache-Control, Pragma, Vary, Set-Cookie, and withCredentials directives', () => {
    const interceptor = new CacheInterceptor();

    // 响应包含 private / no-store / no-cache / max-age=0 时均不得写入缓存
    const nonCacheableHeaders: HttpHeaders[] = [
      new HttpHeaders({ 'Cache-Control': 'private, max-age=300' }),
      new HttpHeaders({ 'Cache-Control': 'no-store' }),
      new HttpHeaders({ 'Cache-Control': 'no-cache' }),
      new HttpHeaders({ 'Cache-Control': 'max-age=0' }),
      new HttpHeaders({ Pragma: 'no-cache' }),
      new HttpHeaders({ Vary: '*' }),
      new HttpHeaders({ 'Set-Cookie': 'sid=abc' }),
    ];

    nonCacheableHeaders.forEach((headers, idx) => {
      const handler = new CountingHttpHandler((_req, call) =>
        new HttpResponse({ status: 200, headers, body: { call } })
      );
      const req = new HttpRequest('GET', `/api/non-cacheable-${idx}`);
      execSync(interceptor, req, handler);
      execSync(interceptor, req, handler);
      expect(handler.calls).toBe(2);
    });

    // 请求携带 Cache-Control: no-cache 或 no-store 时跳过缓存
    const reqDirectiveHandler = new CountingHttpHandler((_req, call) =>
      new HttpResponse({ status: 200, body: { call } })
    );
    const baseReq = new HttpRequest('GET', '/api/items');
    execSync(interceptor, baseReq, reqDirectiveHandler);
    expect(reqDirectiveHandler.calls).toBe(1);

    const noCacheReq = new HttpRequest('GET', '/api/items', {
      headers: new HttpHeaders({ 'Cache-Control': 'no-cache' }),
    });
    execSync(interceptor, noCacheReq, reqDirectiveHandler);
    expect(reqDirectiveHandler.calls).toBe(2);

    const noStoreReq = new HttpRequest('GET', '/api/items-nostore', {
      headers: new HttpHeaders({ 'Cache-Control': 'no-store' }),
    });
    execSync(interceptor, noStoreReq, reqDirectiveHandler);
    execSync(interceptor, new HttpRequest('GET', '/api/items-nostore'), reqDirectiveHandler);
    expect(reqDirectiveHandler.calls).toBe(4);

    // withCredentials: true 默认不缓存（防 HttpOnly Cookie 会话泄露），仅在响应显式声明 public 时缓存
    const credHandler = new CountingHttpHandler((_req, call) =>
      new HttpResponse({ status: 200, body: { call } })
    );
    const credReq = new HttpRequest('GET', '/api/cookie-private', { withCredentials: true });
    execSync(interceptor, credReq, credHandler);
    execSync(interceptor, credReq, credHandler);
    expect(credHandler.calls).toBe(2);

    const publicCredHandler = new CountingHttpHandler((_req, call) =>
      new HttpResponse({
        status: 200,
        headers: new HttpHeaders({ 'Cache-Control': 'public, max-age=60' }),
        body: { call },
      })
    );
    const publicCredReq = new HttpRequest('GET', '/api/cookie-public', { withCredentials: true });
    execSync(interceptor, publicCredReq, publicCredHandler);
    execSync(interceptor, publicCredReq, publicCredHandler);
    expect(publicCredHandler.calls).toBe(1);
  });

  it('invalidates cached GET entries on POST/PUT/PATCH/DELETE and supports explicit clear() / invalidate()', () => {
    const interceptor = new CacheInterceptor();
    const handler = new CountingHttpHandler((_req, call) =>
      new HttpResponse({ status: 200, body: { version: call } })
    );
    const headers = new HttpHeaders({ Authorization: 'Bearer token-writer' });
    const getReq = new HttpRequest('GET', '/api/orders', { headers });

    // 首次 GET 缓存命中
    expect((execSync(interceptor, getReq, handler).body as { version: number }).version).toBe(1);
    expect((execSync(interceptor, getReq, handler).body as { version: number }).version).toBe(1);
    expect(handler.calls).toBe(1);

    // 依次验证 POST / PUT / PATCH / DELETE 均会失效缓存
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE'] as const) {
      const writeReq = method === 'DELETE'
        ? new HttpRequest('DELETE', '/api/orders/1', { headers })
        : new HttpRequest(method, '/api/orders/1', { qty: 2 }, { headers });
      execSync(interceptor, writeReq, handler);

      const beforeCalls = handler.calls;
      const freshGet = execSync(interceptor, getReq, handler);
      expect(handler.calls).toBe(beforeCalls + 1);
      expect((freshGet.body as { version: number }).version).toBe(beforeCalls + 1);
    }

    // 验证 invalidate(prefix) 仅清除匹配前缀
    const otherReq = new HttpRequest('GET', '/api/dictionaries', { headers });
    execSync(interceptor, otherReq, handler);
    const callsAfterDict = handler.calls;

    interceptor.invalidate('/api/orders');
    execSync(interceptor, otherReq, handler);
    expect(handler.calls).toBe(callsAfterDict); // 未匹配前缀仍命中缓存

    execSync(interceptor, getReq, handler);
    expect(handler.calls).toBe(callsAfterDict + 1); // 匹配前缀已失效

    // 验证 clear() 清空全部缓存
    interceptor.clear();
    execSync(interceptor, otherReq, handler);
    expect(handler.calls).toBe(callsAfterDict + 2);
  });
});

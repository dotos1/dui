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
import { Observable, Subject, of } from 'rxjs';
import { TestBed } from '@angular/core/testing';
import { LocalStorageService } from '@dotos1/dui/core/storage';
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

  it('invalidates cached GET entries across different responseTypes when write requests use text/json', () => {
    const interceptor = new CacheInterceptor();
    const headers = new HttpHeaders({ Authorization: 'Bearer token-cross-rt', 'X-Tenant-Id': 't9' });

    // 场景 1：GET(json) 缓存后，DELETE(responseType: 'text') 必须失效该 GET(json) 缓存
    const jsonHandler = new CountingHttpHandler((_req, call) =>
      new HttpResponse({ status: 200, body: { version: call } })
    );
    const getJsonReq = new HttpRequest('GET', '/api/records', { headers, responseType: 'json' });
    expect((execSync(interceptor, getJsonReq, jsonHandler).body as { version: number }).version).toBe(1);
    expect((execSync(interceptor, getJsonReq, jsonHandler).body as { version: number }).version).toBe(1);
    expect(jsonHandler.calls).toBe(1);

    const deleteTextReq = new HttpRequest('DELETE', '/api/records/1', { headers, responseType: 'text' });
    execSync(interceptor, deleteTextReq, jsonHandler);
    expect((execSync(interceptor, getJsonReq, jsonHandler).body as { version: number }).version).toBe(3);

    // 场景 2：GET(blob) 缓存后，POST(responseType: 'json') 必须失效该 GET(blob) 缓存，且 GET(json) 与 GET(blob) 互不串用
    const blobHandler = new CountingHttpHandler((req, call) =>
      req.responseType === 'blob'
        ? new HttpResponse<Blob>({ status: 200, body: new Blob([`blob-${call}`], { type: 'text/plain' }) })
        : new HttpResponse({ status: 200, body: { call } })
    );
    const getBlobReq = new HttpRequest('GET', '/api/files/1', { headers, responseType: 'blob' });
    const getSameUrlJsonReq = new HttpRequest('GET', '/api/files/1', { headers, responseType: 'json' });

    const blob1 = execSync(interceptor, getBlobReq, blobHandler);
    expect(blob1.body instanceof Blob).toBe(true);
    const jsonSameUrl = execSync(interceptor, getSameUrlJsonReq, blobHandler);
    expect(jsonSameUrl.body).toEqual({ call: 2 });
    expect(blobHandler.calls).toBe(2);

    // POST(json) 应同时失效 GET(blob) 与 GET(json) 缓存
    const postJsonReq = new HttpRequest('POST', '/api/files/1', { name: 'updated' }, { headers, responseType: 'json' });
    execSync(interceptor, postJsonReq, blobHandler);

    const callsBeforeReload = blobHandler.calls;
    execSync(interceptor, getBlobReq, blobHandler);
    expect(blobHandler.calls).toBe(callsBeforeReload + 1);
    execSync(interceptor, getSameUrlJsonReq, blobHandler);
    expect(blobHandler.calls).toBe(callsBeforeReload + 2);
  });

  it('deep-clones Blob, ArrayBuffer, Uint8Array, DataView, and circular objects preserving exact view types', () => {
    const interceptor = new CacheInterceptor();

    // Uint8Array 保留 Uint8Array 实例类型且相互独立
    const u8Handler = new CountingHttpHandler(() =>
      new HttpResponse<Uint8Array>({ status: 200, body: new Uint8Array([10, 20, 30, 40]) })
    );
    const u8Req = new HttpRequest('GET', '/api/bin/u8');
    const u8First = execSync(interceptor, u8Req, u8Handler);
    expect(u8First.body instanceof Uint8Array).toBe(true);
    const u8FirstBody = u8First.body as Uint8Array;
    u8FirstBody[0] = 255;

    const u8Second = execSync(interceptor, u8Req, u8Handler);
    expect(u8Handler.calls).toBe(1);
    expect(u8Second.body instanceof Uint8Array).toBe(true);
    expect(Array.from(u8Second.body as Uint8Array)).toEqual([10, 20, 30, 40]);

    // DataView 保留 DataView 实例类型且底层 buffer 独立
    const dvBuf = new ArrayBuffer(8);
    const dvSrc = new DataView(dvBuf, 2, 4);
    dvSrc.setUint32(0, 0x12345678);
    const dvHandler = new CountingHttpHandler(() =>
      new HttpResponse<DataView>({ status: 200, body: dvSrc })
    );
    const dvReq = new HttpRequest('GET', '/api/bin/dv');
    const dvFirst = execSync(interceptor, dvReq, dvHandler);
    expect(dvFirst.body instanceof DataView).toBe(true);
    const dvFirstBody = dvFirst.body as DataView;
    expect(dvFirstBody.byteLength).toBe(4);
    expect(dvFirstBody.getUint32(0)).toBe(0x12345678);
    dvFirstBody.setUint32(0, 0xdeadbeef);

    const dvSecond = execSync(interceptor, dvReq, dvHandler);
    expect(dvHandler.calls).toBe(1);
    expect(dvSecond.body instanceof DataView).toBe(true);
    expect((dvSecond.body as DataView).getUint32(0)).toBe(0x12345678);

    // ArrayBuffer 独立副本
    const abSrc = new Uint8Array([1, 2, 3]).buffer;
    const abHandler = new CountingHttpHandler(() =>
      new HttpResponse<ArrayBuffer>({ status: 200, body: abSrc })
    );
    const abReq = new HttpRequest('GET', '/api/bin/ab');
    const abFirst = execSync(interceptor, abReq, abHandler);
    expect(abFirst.body instanceof ArrayBuffer).toBe(true);
    new Uint8Array(abFirst.body as ArrayBuffer)[0] = 99;

    const abSecond = execSync(interceptor, abReq, abHandler);
    expect(abHandler.calls).toBe(1);
    expect(abSecond.body instanceof ArrayBuffer).toBe(true);
    expect(Array.from(new Uint8Array(abSecond.body as ArrayBuffer))).toEqual([1, 2, 3]);

    // Blob 独立副本
    const blobHandler = new CountingHttpHandler(() =>
      new HttpResponse<Blob>({ status: 200, body: new Blob(['hello-blob'], { type: 'text/plain' }) })
    );
    const blobReq = new HttpRequest('GET', '/api/bin/blob');
    const blobFirst = execSync(interceptor, blobReq, blobHandler);
    const blobSecond = execSync(interceptor, blobReq, blobHandler);
    expect(blobHandler.calls).toBe(1);
    expect(blobFirst.body instanceof Blob).toBe(true);
    expect(blobSecond.body instanceof Blob).toBe(true);
    expect(blobSecond.body).not.toBe(blobFirst.body);
    expect((blobSecond.body as Blob).size).toBe(10);
    expect((blobSecond.body as Blob).type).toBe('text/plain');

    // 循环引用对象深拷贝不栈溢出且引用隔离
    interface CircularNode {
      name: string;
      self?: CircularNode;
    }
    const circHandler = new CountingHttpHandler(() => {
      const node: CircularNode = { name: 'root' };
      node.self = node;
      return new HttpResponse<CircularNode>({ status: 200, body: node });
    });
    const circReq = new HttpRequest('GET', '/api/circular');
    const circFirst = execSync(interceptor, circReq, circHandler).body as CircularNode;
    expect(circFirst.self).toBe(circFirst);
    circFirst.name = 'tampered';

    const circSecond = execSync(interceptor, circReq, circHandler).body as CircularNode;
    expect(circHandler.calls).toBe(1);
    expect(circSecond.self).toBe(circSecond);
    expect(circSecond.name).toBe('root');
  });

  it('evicts stale cached entry when a revalidation GET carries no-store or receives a non-cacheable response', () => {
    const interceptor = new CacheInterceptor();
    let mode: 'cacheable' | 'no-store' | 'private' = 'cacheable';
    const handler = new CountingHttpHandler((_req, call) => {
      if (mode === 'no-store') {
        return new HttpResponse({
          status: 200,
          headers: new HttpHeaders({ 'Cache-Control': 'no-store' }),
          body: { call },
        });
      }
      if (mode === 'private') {
        return new HttpResponse({
          status: 200,
          headers: new HttpHeaders({ 'Cache-Control': 'private' }),
          body: { call },
        });
      }
      return new HttpResponse({ status: 200, body: { call } });
    });

    const plainReq = new HttpRequest('GET', '/api/dynamic-policy');
    // 1. 先缓存一条响应（call=1）
    expect((execSync(interceptor, plainReq, handler).body as { call: number }).call).toBe(1);
    expect((execSync(interceptor, plainReq, handler).body as { call: number }).call).toBe(1);
    expect(handler.calls).toBe(1);

    // 2. 携带 Cache-Control: no-store 发起请求，即使响应未带禁止头也应清除旧缓存
    const reqNoStore = new HttpRequest('GET', '/api/dynamic-policy', {
      headers: new HttpHeaders({ 'Cache-Control': 'no-store' }),
    });
    expect((execSync(interceptor, reqNoStore, handler).body as { call: number }).call).toBe(2);
    // 后续普通 GET 必须重新请求而非命中旧的 call=1
    expect((execSync(interceptor, plainReq, handler).body as { call: number }).call).toBe(3);
    expect(handler.calls).toBe(3);

    // 3. 携带 Cache-Control: no-cache 刷新，服务端返回 Cache-Control: private（不可缓存），应清除旧缓存 call=3
    mode = 'private';
    const reqNoCache = new HttpRequest('GET', '/api/dynamic-policy', {
      headers: new HttpHeaders({ 'Cache-Control': 'no-cache' }),
    });
    expect((execSync(interceptor, reqNoCache, handler).body as { call: number }).call).toBe(4);
    mode = 'cacheable';
    // 旧缓存 call=3 已被删除，后续普通 GET 必须重新请求拿到 call=5
    expect((execSync(interceptor, plainReq, handler).body as { call: number }).call).toBe(5);
    expect(handler.calls).toBe(5);
  });

  it('drops the previous user cache when the app stores its token under a prefixed key and requests carry no Authorization', () => {
    const storage = new LocalStorageService({ prefix: 'dotos', storageType: 'localStorage' });
    TestBed.configureTestingModule({ providers: [{ provide: LocalStorageService, useValue: storage }] });
    const interceptor = TestBed.inject(CacheInterceptor);
    const handler = new CountingHttpHandler((_req, call) => new HttpResponse({ status: 200, body: { call } }));
    const req = new HttpRequest('GET', '/api/me');

    storage.set('access_token', 'token-A');
    expect(window.localStorage.getItem('access_token')).toBeNull();
    expect(execSync(interceptor, req, handler).body).toEqual({ call: 1 });
    expect(execSync(interceptor, req, handler).body).toEqual({ call: 1 });

    storage.set('access_token', 'token-B');
    expect(execSync(interceptor, req, handler).body).toEqual({ call: 2 });

    storage.remove('access_token');
    expect(execSync(interceptor, req, handler).body).toEqual({ call: 3 });
  });

  it('does not let a GET that was in flight during a write store its stale response', () => {
    const interceptor = new CacheInterceptor();
    const pending = new Subject<HttpEvent<unknown>>();
    const req = new HttpRequest('GET', '/api/orders');
    interceptor.intercept(req, { handle: () => pending }).subscribe();

    const handler = new CountingHttpHandler((_req, call) => new HttpResponse({ status: 200, body: { call } }));
    execSync(interceptor, new HttpRequest('POST', '/api/orders', {}), handler);
    pending.next(new HttpResponse({ status: 200, body: { stale: true } }));

    expect(execSync(interceptor, req, handler).body).toEqual({ call: 2 });
  });

  it('invalidates entries cached under another language when a write happens', () => {
    const interceptor = new CacheInterceptor();
    const handler = new CountingHttpHandler((_req, call) => new HttpResponse({ status: 200, body: { call } }));
    const zh = new HttpRequest('GET', '/api/dict', { headers: new HttpHeaders({ 'Accept-Language': 'zh' }) });
    expect(execSync(interceptor, zh, handler).body).toEqual({ call: 1 });
    execSync(interceptor, new HttpRequest('POST', '/api/dict', {}, { headers: new HttpHeaders({ 'Accept-Language': 'en' }) }), handler);
    expect(execSync(interceptor, zh, handler).body).toEqual({ call: 3 });
  });
});

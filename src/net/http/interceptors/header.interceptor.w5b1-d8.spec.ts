/**
 * @fileoverview Regression tests for HeaderInterceptor (Wave 5B-1 Batch D8: T3_ts_dui-S15-02).
 * @zh HeaderInterceptor 回归单测（Wave 5B-1 Batch D8: T3_ts_dui-S15-02）。
 */

import {
  HTTP_INTERCEPTORS,
  HttpClient,
  HttpEvent,
  HttpHandler,
  HttpHeaders,
  HttpParams,
  HttpRequest,
  HttpResponse,
  provideHttpClient,
  withInterceptorsFromDi,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Observable, of } from 'rxjs';
import { HeaderInterceptor } from './header.interceptor';

function runHeaderInterceptor(
  interceptor: HeaderInterceptor,
  req: HttpRequest<unknown>
): HttpRequest<unknown> {
  let captured: HttpRequest<unknown> | null = null;
  const next: HttpHandler = {
    handle(r: HttpRequest<unknown>): Observable<HttpEvent<unknown>> {
      captured = r;
      return of(new HttpResponse({ status: 200, body: {} }));
    },
  };
  interceptor.intercept(req, next).subscribe();
  if (!captured) {
    throw new Error('Expected next.handle to be called');
  }
  return captured;
}

describe('HeaderInterceptor (W5B1-D8: T3_ts_dui-S15-02)', () => {
  const interceptor = new HeaderInterceptor();

  describe('negative / contract-violation prevention', () => {
    for (const method of ['GET', 'HEAD', 'OPTIONS'] as const) {
      it(`does not attach Content-Type to body-less ${method} requests`, () => {
        const req = new HttpRequest<unknown>(method, '/api/items', null);
        const out = runHeaderInterceptor(interceptor, req);
        expect(out).toBe(req);
        expect(out.headers.has('Content-Type')).toBe(false);
      });
    }

    for (const method of ['PUT', 'PATCH', 'DELETE'] as const) {
      it(`does not overwrite Content-Type on ${method} requests with plain JSON object body`, () => {
        const req = new HttpRequest<unknown>(method, '/api/items/1', { name: 'well-a' }, {});
        const out = runHeaderInterceptor(interceptor, req);
        expect(out).toBe(req);
        expect(out.body).toEqual({ name: 'well-a' });
        expect(out.headers.has('Content-Type')).toBe(false);
      });
    }

    it('does not overwrite Content-Type on PUT requests with JSON array or JSON string', () => {
      const arrReq = new HttpRequest<unknown>('PUT', '/api/items', [{ id: 1 }]);
      const strReq = new HttpRequest<unknown>('PUT', '/api/items', '{"id":1}');
      expect(runHeaderInterceptor(interceptor, arrReq).headers.has('Content-Type')).toBe(false);
      expect(runHeaderInterceptor(interceptor, strReq).headers.has('Content-Type')).toBe(false);
    });

    it('does not overwrite Content-Type on PUT/PATCH/DELETE with FormData, Blob, ArrayBuffer, or null', () => {
      const bodies: unknown[] = [
        new FormData(),
        new Blob(['binary'], { type: 'application/octet-stream' }),
        new ArrayBuffer(8),
        new Uint8Array([1, 2, 3]),
        null,
      ];
      for (const body of bodies) {
        const req = new HttpRequest<unknown>('PUT', '/api/upload', body);
        const out = runHeaderInterceptor(interceptor, req);
        expect(out).toBe(req);
        expect(out.headers.has('Content-Type')).toBe(false);
      }
    });

    it('preserves caller-specified Content-Type header even when body looks form-encoded', () => {
      const req = new HttpRequest<unknown>('PUT', '/api/raw', 'a=1&b=2', {
        headers: new HttpHeaders({ 'Content-Type': 'text/plain' }),
      });
      const out = runHeaderInterceptor(interceptor, req);
      expect(out).toBe(req);
      expect(out.headers.get('Content-Type')).toBe('text/plain');
    });

    it('passes POST requests through unchanged', () => {
      const req = new HttpRequest<unknown>('POST', '/api/items', 'a=1&b=2');
      const out = runHeaderInterceptor(interceptor, req);
      expect(out).toBe(req);
      expect(out.headers.has('Content-Type')).toBe(false);
    });
  });

  describe('positive / legitimate form-encoded requests & HttpClient integration', () => {
    for (const method of ['PUT', 'PATCH', 'DELETE'] as const) {
      it(`sets application/x-www-form-urlencoded for ${method} with form-encoded string and no explicit header`, () => {
        const req = new HttpRequest<unknown>(method, '/api/form', 'a=1&b=2', {});
        const out = runHeaderInterceptor(interceptor, req);
        expect(out.body).toBe('a=1&b=2');
        expect(out.headers.get('Content-Type')).toBe('application/x-www-form-urlencoded');
      });
    }

    it('sets application/x-www-form-urlencoded for PUT with URLSearchParams', () => {
      const req = new HttpRequest<unknown>('PUT', '/api/form', new URLSearchParams({ k: 'v' }));
      const out = runHeaderInterceptor(interceptor, req);
      expect(out.headers.get('Content-Type')).toBe('application/x-www-form-urlencoded');
    });

    it('integrates with HttpClient: JSON PUT keeps Angular auto-detection while form string gets form header', () => {
      TestBed.configureTestingModule({
        providers: [
          provideHttpClient(withInterceptorsFromDi()),
          provideHttpClientTesting(),
          { provide: HTTP_INTERCEPTORS, useClass: HeaderInterceptor, multi: true },
        ],
      });
      const http = TestBed.inject(HttpClient);
      const httpMock = TestBed.inject(HttpTestingController);

      http.put('/api/json', { ok: true }).subscribe();
      const jsonReq = httpMock.expectOne('/api/json');
      expect(jsonReq.request.headers.get('Content-Type')).toBeNull();
      expect(jsonReq.request.detectContentTypeHeader()).toBe('application/json');
      jsonReq.flush({});

      http.put('/api/form-str', 'x=1&y=2').subscribe();
      const formReq = httpMock.expectOne('/api/form-str');
      expect(formReq.request.headers.get('Content-Type')).toBe('application/x-www-form-urlencoded');
      formReq.flush({});

      http.put('/api/http-params', new HttpParams().set('x', '1')).subscribe();
      const paramsReq = httpMock.expectOne('/api/http-params');
      expect(paramsReq.request.detectContentTypeHeader()).toBe('application/x-www-form-urlencoded;charset=UTF-8');
      paramsReq.flush({});

      http.get('/api/list').subscribe();
      const getReq = httpMock.expectOne('/api/list');
      expect(getReq.request.headers.has('Content-Type')).toBe(false);
      getReq.flush([]);

      httpMock.verify();
    });
  });
});

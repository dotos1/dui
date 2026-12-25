/**
 * @fileoverview Regression tests for SecurePipe and SecureImagePipe null/empty URL guards (Wave 5D Stage 1 Batch dui-u4, Item T3_ts_dui-S19-10).
 * @zh SecurePipe 与 SecureImagePipe 空 URL 守卫回归测试（Wave 5D Stage 1 Batch dui-u4，缺陷 T3_ts_dui-S19-10）。
 */

import { HttpClient, HttpEvent, HttpHandler, HttpRequest, HttpResponse } from '@angular/common/http';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { Observable, of } from 'rxjs';
import { SecurePipe } from './secure-pipe';
import { SecureImagePipe } from './secure-image.pipe';

class StubHttpHandler implements HttpHandler {
  public requests: HttpRequest<unknown>[] = [];
  private readonly responder: (req: HttpRequest<unknown>) => HttpResponse<Blob>;

  constructor(responder: (req: HttpRequest<unknown>) => HttpResponse<Blob>) {
    this.responder = responder;
  }

  handle(req: HttpRequest<unknown>): Observable<HttpEvent<unknown>> {
    this.requests.push(req);
    return of(this.responder(req));
  }
}

class StubDomSanitizer extends DomSanitizer {
  override sanitize(): string | null {
    return null;
  }
  override bypassSecurityTrustHtml(value: string): string {
    return value;
  }
  override bypassSecurityTrustStyle(value: string): string {
    return value;
  }
  override bypassSecurityTrustScript(value: string): string {
    return value;
  }
  override bypassSecurityTrustUrl(value: string): SafeUrl {
    return `safe:${value}`;
  }
  override bypassSecurityTrustResourceUrl(value: string): string {
    return value;
  }
}

describe('SecurePipe & SecureImagePipe (Wave 5D dui-u4 / T3_ts_dui-S19-10)', () => {
  let originalCreateObjectURL: typeof URL.createObjectURL | undefined;
  let originalRevokeObjectURL: typeof URL.revokeObjectURL | undefined;

  beforeEach(() => {
    originalCreateObjectURL = URL.createObjectURL;
    originalRevokeObjectURL = URL.revokeObjectURL;
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: jasmine.createSpy('createObjectURL').and.callFake((_blob: Blob) => 'blob:mock-object-url'),
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: jasmine.createSpy('revokeObjectURL'),
    });
  });

  afterEach(() => {
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: originalCreateObjectURL,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: originalRevokeObjectURL,
    });
  });

  it('SecurePipe guards null, undefined, empty, and whitespace URLs against real HttpClient without throwing or requesting', () => {
    const handler = new StubHttpHandler(() => new HttpResponse({ body: new Blob(['x']) }));
    const http = new HttpClient(handler);
    const pipe = new SecurePipe(http, new StubDomSanitizer());

    const falsyInputs: Array<string | null | undefined> = [null, undefined, '', '   '];
    const firstStream = pipe.transform(null);
    for (const input of falsyInputs) {
      let emitted: SafeUrl | null | undefined;
      expect(() => {
        const obs$ = pipe.transform(input);
        expect(obs$).toBe(firstStream);
        obs$.subscribe((v) => {
          emitted = v;
        });
      }).not.toThrow();
      expect(emitted).toBeNull();
    }

    expect(handler.requests.length).toBe(0);
    pipe.ngOnDestroy();
  });

  it('SecurePipe fetches valid URL once, caches Observable per URL, and revokes object URL when cleared or destroyed', () => {
    const blob = new Blob(['avatar-bytes'], { type: 'image/png' });
    const handler = new StubHttpHandler(() => new HttpResponse({ body: blob }));
    const http = new HttpClient(handler);
    const pipe = new SecurePipe(http, new StubDomSanitizer());

    const obs1 = pipe.transform('/api/avatar/1');
    const obs2 = pipe.transform('/api/avatar/1');
    expect(obs2).toBe(obs1);

    let safeResult: SafeUrl | null = null;
    obs1.subscribe((v) => {
      safeResult = v;
    });
    expect(handler.requests.length).toBe(1);
    expect(handler.requests[0].url).toBe('/api/avatar/1');
    expect(handler.requests[0].responseType).toBe('blob');
    expect(safeResult).toBe('safe:blob:mock-object-url');

    // 从有效 URL 切换为 null 时应释放先前创建的 object URL
    let clearedResult: SafeUrl | null | undefined;
    pipe.transform(null).subscribe((v) => {
      clearedResult = v;
    });
    expect(clearedResult).toBeNull();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-object-url');

    pipe.ngOnDestroy();
  });

  it('SecureImagePipe guards null, undefined, empty, and whitespace URLs against real HttpClient without throwing or requesting', () => {
    const handler = new StubHttpHandler(() => new HttpResponse({ body: new Blob(['x']) }));
    const http = new HttpClient(handler);
    const pipe = new SecureImagePipe(http);

    const firstStream = pipe.transform(undefined);
    for (const input of [null, undefined, '', ' \t ']) {
      let emitted: string | ArrayBuffer | null | undefined;
      expect(() => {
        const obs$ = pipe.transform(input);
        expect(obs$).toBe(firstStream);
        obs$.subscribe((v) => {
          emitted = v;
        });
      }).not.toThrow();
      expect(emitted).toBeNull();
    }

    expect(handler.requests.length).toBe(0);
  });

  it('SecureImagePipe fetches valid URL as blob with activityInterceptor=false header and emits data URL', (done) => {
    const blob = new Blob(['img'], { type: 'text/plain' });
    const handler = new StubHttpHandler(() => new HttpResponse({ body: blob }));
    const http = new HttpClient(handler);
    const pipe = new SecureImagePipe(http);

    pipe.transform('/api/photo/42').subscribe({
      next: (result) => {
        expect(handler.requests.length).toBe(1);
        expect(handler.requests[0].url).toBe('/api/photo/42');
        expect(handler.requests[0].headers.get('activityInterceptor')).toBe('false');
        expect(handler.requests[0].responseType).toBe('blob');
        expect(typeof result).toBe('string');
        expect(String(result).startsWith('data:text/plain;base64,')).toBe(true);
        done();
      },
      error: (err) => done.fail(String(err)),
    });
  });
});

import { ChangeDetectorRef } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { of, throwError } from 'rxjs';
import { OpenGraphMetaData } from '../interfaces/open-graph-meta-data';
import { LinkPreviewCacheService } from '../services/link-preview-cache.service';
import { LinkPreviewComponent } from './link-preview.component';

function decodeServerQueryParam(requestUrl: string, paramName = 'url'): string {
  const query = requestUrl.split('?')[1] ?? '';
  const params = new URLSearchParams(query);
  const rawBase64 = params.get(paramName) ?? '';
  const binary = atob(rawBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function createComponent(): {
  comp: LinkPreviewComponent;
  cacheSvc: LinkPreviewCacheService;
  markForCheckSpy: jasmine.Spy;
} {
  const sanitizer = {
    bypassSecurityTrustHtml: (val: string): SafeHtml => val as SafeHtml,
  } as DomSanitizer;
  const cacheSvc = new LinkPreviewCacheService();
  const markForCheckSpy = jasmine.createSpy('markForCheck');
  const cdr = {
    markForCheck: markForCheckSpy,
  } as Partial<ChangeDetectorRef> as ChangeDetectorRef;
  const comp = new LinkPreviewComponent(sanitizer, cacheSvc, cdr);
  comp.apiRoute = 'https://api.example.com/get-meta-data';
  return { comp, cacheSvc, markForCheckSpy };
}

describe('LinkPreviewComponent (W5B1-D10 / T3_ts_dui-S20-15)', () => {
  it('encodes non-ASCII / Chinese URLs without throwing InvalidCharacterError and round-trips via UTF-8 Base64', () => {
    const { comp } = createComponent();
    const capturedUrls: string[] = [];
    const targetUrl = 'https://example.com/文档/链接预览?q=中文测试';

    comp.links = [targetUrl];
    comp.getApiEndpoint$ = (requestUrl: string) => {
      capturedUrls.push(requestUrl);
      const meta = { 'og:title': '中文标题' } as Partial<OpenGraphMetaData> as OpenGraphMetaData;
      return of(meta);
    };

    expect(() => comp.ngOnChanges()).not.toThrow();
    expect(capturedUrls.length).toBe(1);
    expect(decodeServerQueryParam(capturedUrls[0])).toBe(targetUrl);
    expect(comp.previews.length).toBe(1);
    expect(comp.previews[0]['og:title']).toBe('中文标题');
    expect(typeof comp.previews[0].timestampMs).toBe('number');
    comp.ngOnDestroy();
  });

  it('percent-encodes Base64 +, /, = characters so server query decoding does not turn + into space', () => {
    const { comp } = createComponent();
    const capturedUrls: string[] = [];
    // btoa('https://example.com/?q=>>') contains '+' and '='
    const targetUrl = 'https://example.com/?q=>>';
    expect(btoa(targetUrl)).toContain('+');

    comp.links = [targetUrl];
    comp.getApiEndpoint$ = (requestUrl: string) => {
      capturedUrls.push(requestUrl);
      return of({ 'og:title': 'Encoded Plus' });
    };

    comp.ngOnChanges();
    expect(capturedUrls.length).toBe(1);
    const rawParamValue = capturedUrls[0].split('url=')[1];
    expect(rawParamValue).not.toContain('+');
    expect(rawParamValue).not.toContain('=');
    expect(rawParamValue).toContain('%2B');
    expect(decodeServerQueryParam(capturedUrls[0])).toBe(targetUrl);
    comp.ngOnDestroy();
  });

  it('handles null API responses and Observable errors safely without crashing or leaving spinner stuck', () => {
    const { comp } = createComponent();

    comp.links = ['https://example.com/empty', 'https://example.com/error'];
    comp.getApiEndpoint$ = (requestUrl: string) => {
      if (decodeServerQueryParam(requestUrl).endsWith('/empty')) {
        return of(null);
      }
      return throwError(() => new Error('HTTP 500'));
    };

    expect(() => comp.ngOnChanges()).not.toThrow();
    expect(comp.previews.length).toBe(0);
    expect(comp.showLoadingSpinner).toBe(false);
    comp.ngOnDestroy();
  });

  it('serves subsequent requests from cache for valid responses', () => {
    const { comp } = createComponent();
    let apiCallCount = 0;
    const targetUrl = 'https://example.com/article';

    comp.links = [targetUrl];
    comp.getApiEndpoint$ = () => {
      apiCallCount++;
      return of({ 'og:title': 'Cached Article' });
    };

    comp.ngOnChanges();
    expect(apiCallCount).toBe(1);
    expect(comp.previews.length).toBe(1);

    comp.ngOnChanges();
    expect(apiCallCount).toBe(1);
    expect(comp.previews.length).toBe(1);
    expect(comp.previews[0]['og:title']).toBe('Cached Article');
    comp.ngOnDestroy();
  });
});

/**
 * @fileoverview Regression tests for SVGCacheService cache=false bypass and bounded LRU eviction (W5D-U2 / T3_ts_dui-S06-03).
 * @zh SVGCacheService 遵守 cache=false 参数与静态缓存 LRU 容量上限回归测试（W5D-U2 / T3_ts_dui-S06-03）。
 */

import { HttpBackend, HttpClient, HttpEvent, HttpRequest, HttpResponse } from '@angular/common/http';
import { Renderer2, RendererFactory2 } from '@angular/core';
import { Observable, Subject, of } from 'rxjs';
import { InlineSVGConfig } from './inline-svg.config';
import { SVGCacheService } from './svg-cache.service';

class StubHttpBackend implements HttpBackend {
  readonly requestedUrls: string[] = [];
  private readonly pending = new Map<string, Subject<HttpEvent<string>>>();
  private responder: (url: string, callIndex: number) => Observable<HttpEvent<string>>;

  constructor(responder?: (url: string, callIndex: number) => Observable<HttpEvent<string>>) {
    this.responder = responder ?? ((url: string) => {
      const body = url.endsWith('.svg')
        ? `<svg xmlns="http://www.w3.org/2000/svg" data-url="${url}"><circle r="4"/></svg>`
        : `img:${url}`;
      return of(new HttpResponse<string>({ status: 200, body }));
    });
  }

  deferUrl(url: string): Subject<HttpEvent<string>> {
    const subj = new Subject<HttpEvent<string>>();
    this.pending.set(url, subj);
    return subj;
  }

  handle(req: HttpRequest<unknown>): Observable<HttpEvent<unknown>> {
    this.requestedUrls.push(req.url);
    const deferred = this.pending.get(req.url);
    if (deferred) {
      this.pending.delete(req.url);
      return deferred.asObservable();
    }
    return this.responder(req.url, this.requestedUrls.length);
  }
}

function createService(backend: StubHttpBackend): SVGCacheService {
  const httpClient = new HttpClient(backend);
  const renderer = {
    createElement: (tag: string): HTMLElement => document.createElement(tag)
  } as Renderer2;
  const rendererFactory: RendererFactory2 = {
    createRenderer: (): Renderer2 => renderer
  };
  const config: InlineSVGConfig = { bypassHttpClientInterceptorChain: false };
  return new SVGCacheService('', null, config, httpClient, backend, rendererFactory);
}

function clearStaticCaches(): void {
  const cache: unknown = Reflect.get(SVGCacheService, '_cache');
  const inProgress: unknown = Reflect.get(SVGCacheService, '_inProgressReqs');
  const imageCache: unknown = Reflect.get(SVGCacheService, '_imageCache');
  const imageInProgress: unknown = Reflect.get(SVGCacheService, '_imageInProgressReqs');
  if (cache instanceof Map) {
    cache.clear();
  }
  if (inProgress instanceof Map) {
    inProgress.clear();
  }
  if (imageCache instanceof Map) {
    imageCache.clear();
  }
  if (imageInProgress instanceof Map) {
    imageInProgress.clear();
  }
}

function getSvgCacheMap(): Map<string, SVGElement> {
  const cache: unknown = Reflect.get(SVGCacheService, '_cache');
  if (!(cache instanceof Map)) {
    throw new Error('Expected SVGCacheService._cache to be initialized as Map');
  }
  return cache as Map<string, SVGElement>;
}

function getImageCacheMap(): Map<string, unknown> {
  const cache: unknown = Reflect.get(SVGCacheService, '_imageCache');
  if (!(cache instanceof Map)) {
    throw new Error('Expected SVGCacheService._imageCache to be initialized as Map');
  }
  return cache as Map<string, unknown>;
}

describe('SVGCacheService (W5D-U2 / T3_ts_dui-S06-03)', () => {
  beforeEach(() => {
    clearStaticCaches();
  });

  afterEach(() => {
    clearStaticCaches();
  });

  it('caches SVG and image responses when cache=true and returns distinct SVG clones', () => {
    const backend = new StubHttpBackend();
    const service = createService(backend);

    let firstSvg: SVGElement | undefined;
    let secondSvg: SVGElement | undefined;
    service.getSVG('/icons/home.svg', false, true).subscribe((el: SVGElement) => { firstSvg = el; });
    service.getSVG('/icons/home.svg', false, true).subscribe((el: SVGElement) => { secondSvg = el; });

    expect(backend.requestedUrls).toEqual(['/icons/home.svg']);
    expect(firstSvg).toBeDefined();
    expect(secondSvg).toBeDefined();
    expect(firstSvg).not.toBe(secondSvg);
    expect(getSvgCacheMap().size).toBe(1);

    let firstImg: unknown;
    let secondImg: unknown;
    service.getImage('/img/logo.txt', false, true).subscribe((val: unknown) => { firstImg = val; });
    service.getImage('/img/logo.txt', false, true).subscribe((val: unknown) => { secondImg = val; });

    expect(firstImg).toBe('img:/img/logo.txt');
    expect(secondImg).toBe('img:/img/logo.txt');
    expect(backend.requestedUrls).toEqual(['/icons/home.svg', '/img/logo.txt']);
    expect(getImageCacheMap().size).toBe(1);
  });

  it('does not write to static caches or reuse in-flight cached requests when cache=false', () => {
    let callSeq = 0;
    const backend = new StubHttpBackend((url: string) => {
      callSeq += 1;
      const body = url.endsWith('.svg')
        ? `<svg xmlns="http://www.w3.org/2000/svg" data-seq="${callSeq}"><rect width="1" height="1"/></svg>`
        : `payload-${callSeq}`;
      return of(new HttpResponse<string>({ status: 200, body }));
    });
    const service = createService(backend);

    // Trigger an in-flight cached request first
    const inflightSvg = backend.deferUrl('/icons/dynamic.svg');
    const cachedResults: SVGElement[] = [];
    service.getSVG('/icons/dynamic.svg', false, true).subscribe((el: SVGElement) => cachedResults.push(el));

    // A concurrent cache=false request must bypass _inProgressReqs and NOT pollute _cache
    const uncachedResults: SVGElement[] = [];
    service.getSVG('/icons/dynamic.svg', false, false).subscribe((el: SVGElement) => uncachedResults.push(el));
    service.getSVG('/icons/dynamic.svg', false, false).subscribe((el: SVGElement) => uncachedResults.push(el));

    expect(uncachedResults.length).toBe(2);
    expect(uncachedResults[0].getAttribute('data-seq')).toBe('1');
    expect(uncachedResults[1].getAttribute('data-seq')).toBe('2');
    expect(getSvgCacheMap().size).toBe(0);

    // Completing the cached request populates the cache once
    inflightSvg.next(new HttpResponse<string>({
      status: 200,
      body: '<svg xmlns="http://www.w3.org/2000/svg" data-seq="cached"><circle r="2"/></svg>'
    }));
    inflightSvg.complete();
    expect(cachedResults.length).toBe(1);
    expect(getSvgCacheMap().size).toBe(1);

    // Image cache=false must also bypass _imageInProgressReqs and never write to _imageCache
    const inflightImg = backend.deferUrl('/img/dynamic.txt');
    const cachedImgs: unknown[] = [];
    service.getImage('/img/dynamic.txt', false, true).subscribe((v: unknown) => cachedImgs.push(v));

    const uncachedImgs: unknown[] = [];
    service.getImage('/img/dynamic.txt', false, false).subscribe((v: unknown) => uncachedImgs.push(v));
    service.getImage('/img/dynamic.txt', false, false).subscribe((v: unknown) => uncachedImgs.push(v));

    expect(uncachedImgs).toEqual(['payload-3', 'payload-4']);
    expect(getImageCacheMap().size).toBe(0);

    inflightImg.next(new HttpResponse<string>({ status: 200, body: 'cached-img' }));
    inflightImg.complete();
    expect(cachedImgs).toEqual(['cached-img']);
    expect(getImageCacheMap().size).toBe(1);
  });

  it('bounds static SVG and image caches to MAX_CACHE_SIZE using LRU eviction', () => {
    const backend = new StubHttpBackend();
    const service = createService(backend);
    const limit = SVGCacheService.MAX_CACHE_SIZE;

    // Fill SVG cache to exact capacity
    for (let i = 0; i < limit; i++) {
      service.getSVG(`/svg/item-${i}.svg`, false, true).subscribe();
    }
    expect(getSvgCacheMap().size).toBe(limit);

    // Touch item-0 so item-1 becomes the least recently used
    service.getSVG('/svg/item-0.svg', false, true).subscribe();
    expect(backend.requestedUrls.length).toBe(limit);

    // Insert one more entry -> must evict item-1 while keeping item-0
    service.getSVG(`/svg/item-${limit}.svg`, false, true).subscribe();
    expect(getSvgCacheMap().size).toBe(limit);
    expect(getSvgCacheMap().has('/svg/item-0.svg')).toBe(true);
    expect(getSvgCacheMap().has('/svg/item-1.svg')).toBe(false);
    expect(getSvgCacheMap().has(`/svg/item-${limit}.svg`)).toBe(true);

    // Same LRU bound applies to _imageCache
    for (let i = 0; i < limit + 5; i++) {
      service.getImage(`/img/item-${i}.txt`, false, true).subscribe();
    }
    expect(getImageCacheMap().size).toBe(limit);
    expect(getImageCacheMap().has('/img/item-0.txt')).toBe(false);
    expect(getImageCacheMap().has(`/img/item-${limit + 4}.txt`)).toBe(true);
  });
});

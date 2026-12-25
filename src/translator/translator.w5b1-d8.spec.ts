/**
 * @fileoverview Regression tests for translator services (Wave 5B-1 Batch D8: S17-01, S17-02, S17-03, S17-04).
 * @zh 翻译模块回归单测（Wave 5B-1 Batch D8: S17-01, S17-02, S17-03, S17-04）。
 */

import { HttpClient } from '@angular/common/http';
import { Observable, Subject, of, throwError } from 'rxjs';
import { MissingTranslationHandler } from './missing-translation-handler';
import { TranslateFakeCompiler } from './translate.compiler';
import { TranslateLoader } from './translate.loader';
import { TranslateLoaderService } from './translate-loader.service';
import { TranslateDefaultParser } from './translate.parser';
import { TranslateService } from './translate.service';
import { TranslateStore } from './translate.store';
import { TranslationService } from './translation.service';

class NoopMissingTranslationHandler implements MissingTranslationHandler {
  handle(): undefined {
    return undefined;
  }
}

function createTranslateService(loader: TranslateLoader, isolate = false): TranslateService {
  return new TranslateService(
    new TranslateStore(),
    loader,
    new TranslateFakeCompiler(),
    new TranslateDefaultParser(),
    new NoopMissingTranslationHandler(),
    true,
    isolate,
    false,
    ''
  );
}

function createHttpStub(handler: (url: string) => Observable<unknown>): HttpClient {
  const http: HttpClient = Object.create(HttpClient.prototype);
  Object.defineProperty(http, 'get', { value: handler, configurable: true });
  return http;
}

describe('Translator services (W5B1-D8: S17-01 ~ S17-04)', () => {
  afterEach(() => {
    document.cookie = 'localex=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
    document.documentElement.removeAttribute('dir');
    document.documentElement.removeAttribute('lang');
    document.body.removeAttribute('dir');
  });

  describe('T3_ts_dui-S17-01: TranslateLoaderService.getTranslation error propagation & teardown', () => {
    it('negative: does not emit {} before error so TranslateService take(1) propagates failure and falls back to defaultLang', async () => {
      const http = createHttpStub((url: string) => {
        if (url.includes('/fr_FR.json')) {
          return throwError(() => ({ status: 404 }));
        }
        if (url.includes('/zh_CN.json')) {
          return of({ GREETING: '你好' });
        }
        return throwError(() => ({ status: 404 }));
      });
      const loader = new TranslateLoaderService(http);
      const translate = createTranslateService(loader);
      translate.getBrowserCultureLang = () => 'zh_CN';
      const service = new TranslationService(translate, loader, [
        { name: 'app', source: 'assets/i18n' },
      ]);

      let nextCount = 0;
      let errSeen = false;
      await new Promise<void>((resolve) => {
        translate.getTranslation('fr_FR').subscribe({
          next: () => {
            nextCount++;
          },
          error: () => {
            errSeen = true;
            resolve();
          },
          complete: () => resolve(),
        });
      });

      expect(nextCount).toBe(0);
      expect(errSeen).toBe(true);
      expect(translate.translations['fr_FR']).toBeUndefined();

      // Re-test fallback via loadTranslation on another failing language (ja_JP -> zh_CN)
      service.userLang = 'ja_JP';
      await service.loadTranslation('ja_JP', 'zh_CN');
      expect(translate.currentLang).toBe('zh_CN');
      expect(service.instant('GREETING')).toBe('你好');
    });

    it('negative: unsubscribing from getTranslation tears down in-flight HTTP subscriptions', () => {
      let unsubscribed = false;
      const http = createHttpStub(
        () =>
          new Observable(() => {
            return () => {
              unsubscribed = true;
            };
          })
      );
      const loader = new TranslateLoaderService(http);
      loader.registerProvider('core', 'assets/i18n');

      const sub = loader.getTranslation('en_US').subscribe();
      expect(unsubscribed).toBe(false);
      sub.unsubscribe();
      expect(unsubscribed).toBe(true);
    });

    it('positive: emits merged translations and completes when all providers succeed', async () => {
      const http = createHttpStub((url: string) => {
        if (url.includes('/core/en_US.json')) {
          return of({ A: 'from-core', SHARED: 'core' });
        }
        if (url.includes('/app/en_US.json')) {
          return of({ B: 'from-app', SHARED: 'app' });
        }
        return throwError(() => ({ status: 404 }));
      });
      const loader = new TranslateLoaderService(http);
      loader.registerProvider('core', 'assets/i18n');
      loader.registerProvider('app', 'assets/i18n');

      const emitted: Record<string, unknown>[] = [];
      let completed = false;
      await new Promise<void>((resolve, reject) => {
        loader.getTranslation('en_US').subscribe({
          next: (data) => emitted.push(data),
          error: reject,
          complete: () => {
            completed = true;
            resolve();
          },
        });
      });

      expect(completed).toBe(true);
      expect(emitted).toEqual([{ A: 'from-core', B: 'from-app', SHARED: 'app' }]);
    });
  });

  describe('T3_ts_dui-S17-02: TranslateService per-lang pending isolation & error cache eviction', () => {
    it('negative: concurrent multi-lang loads do not cross-contaminate get() or prematurely clear pending', () => {
      const zh$ = new Subject<Record<string, string>>();
      const en$ = new Subject<Record<string, string>>();
      const loader: TranslateLoader = {
        getTranslation(lang: string) {
          return lang === 'zh_CN' ? zh$.asObservable() : en$.asObservable();
        },
      };
      const translate = createTranslateService(loader);

      translate.setDefaultLang('zh_CN');
      translate.use('en_US');
      // Start zh_CN finished first while en_US is still pending
      zh$.next({ TITLE: '中文标题' });
      zh$.complete();

      const results: string[] = [];
      translate.get('TITLE').subscribe((val) => results.push(String(val)));
      // Must still wait for en_US rather than returning raw key or zh_CN immediately
      expect(results).toEqual([]);

      en$.next({ TITLE: 'English Title' });
      en$.complete();
      expect(results).toEqual(['English Title']);
    });

    it('negative: failed initial use(lang) is evicted and direct retry use(lang) reloads without resetting currentLang', () => {
      // Async initial failure when currentLang starts empty (isolate=true) then direct retry with same lang
      let asyncAttempts = 0;
      const asyncFail$ = new Subject<Record<string, string>>();
      const asyncLoader: TranslateLoader = {
        getTranslation(lang: string) {
          asyncAttempts++;
          if (asyncAttempts === 1) {
            return asyncFail$.asObservable();
          }
          return of({ OK: `loaded-${lang}-${asyncAttempts}` });
        },
      };
      const translateAsync = createTranslateService(asyncLoader, true);

      let firstErr: unknown;
      translateAsync.use('de_DE').subscribe({ error: (e) => (firstErr = e) });
      asyncFail$.error(new Error('network down'));
      expect(firstErr).toBeDefined();
      expect(translateAsync.currentLang).toBe('de_DE');
      expect(translateAsync.translations['de_DE']).toBeUndefined();

      // Direct retry without manually resetting currentLang
      let retryVal: unknown;
      let langChangeCount = 0;
      translateAsync.onLangChange.subscribe(() => langChangeCount++);
      translateAsync.use('de_DE').subscribe((v) => (retryVal = v));
      expect(retryVal).toEqual({ OK: 'loaded-de_DE-2' });
      expect(translateAsync.translations['de_DE']).toEqual({ OK: 'loaded-de_DE-2' });
      expect(langChangeCount).toBe(1);

      // Subsequent use('de_DE') once loaded short-circuits without re-fetching
      let cachedVal: unknown;
      translateAsync.use('de_DE').subscribe((v) => (cachedVal = v));
      expect(cachedVal).toEqual({ OK: 'loaded-de_DE-2' });
      expect(asyncAttempts).toBe(2);

      // Sync initial failure when currentLang starts empty (isolate=true) then direct retry without resetting currentLang
      let syncAttempts = 0;
      const syncLoader: TranslateLoader = {
        getTranslation(lang: string) {
          syncAttempts++;
          if (syncAttempts === 1) {
            return throwError(() => new Error('sync 500'));
          }
          return of({ OK: `loaded-${lang}-${syncAttempts}` });
        },
      };
      const translateSync = createTranslateService(syncLoader, true);

      let syncErr: unknown;
      translateSync.use('es_ES').subscribe({ error: (e) => (syncErr = e) });
      expect(syncErr).toBeDefined();
      expect(translateSync.currentLang).toBe('es_ES');
      expect(translateSync.translations['es_ES']).toBeUndefined();

      let syncRetryVal: unknown;
      translateSync.use('es_ES').subscribe((v) => (syncRetryVal = v));
      expect(syncRetryVal).toEqual({ OK: 'loaded-es_ES-2' });
      expect(syncAttempts).toBe(2);

      // Store-backed service (isolate=false) where default store.currentLang === 'en' before translations['en'] is loaded:
      // initial use('en') fails, and direct retry use('en') still retries and loads successfully
      let storeAttempts = 0;
      const storeLoader: TranslateLoader = {
        getTranslation(lang: string) {
          storeAttempts++;
          if (storeAttempts === 1) {
            return throwError(() => new Error('en 503'));
          }
          return of({ OK: `store-${lang}-${storeAttempts}` });
        },
      };
      const translateStore = createTranslateService(storeLoader, false);
      expect(translateStore.currentLang).toBe('en');

      let storeErr: unknown;
      translateStore.use('en').subscribe({ error: (e) => (storeErr = e) });
      expect(storeErr).toBeDefined();
      expect(translateStore.translations['en']).toBeUndefined();

      let storeRetryVal: unknown;
      translateStore.use('en').subscribe((v) => (storeRetryVal = v));
      expect(storeRetryVal).toEqual({ OK: 'store-en-2' });
      expect(storeAttempts).toBe(2);

      // Concurrent duplicate use() while initial load is in flight shares pending stream and emits onLangChange once
      let inFlightCalls = 0;
      const inFlight$ = new Subject<Record<string, string>>();
      const inFlightLoader: TranslateLoader = {
        getTranslation() {
          inFlightCalls++;
          return inFlight$.asObservable();
        },
      };
      const translateInFlight = createTranslateService(inFlightLoader, true);
      let inFlightLangChanges = 0;
      translateInFlight.onLangChange.subscribe(() => inFlightLangChanges++);

      const seenA: unknown[] = [];
      const seenB: unknown[] = [];
      translateInFlight.use('fr_FR').subscribe((v) => seenA.push(v));
      translateInFlight.use('fr_FR').subscribe((v) => seenB.push(v));
      expect(inFlightCalls).toBe(1);

      inFlight$.next({ HI: 'Bonjour' });
      inFlight$.complete();
      expect(seenA).toEqual([{ HI: 'Bonjour' }]);
      expect(seenB).toEqual([{ HI: 'Bonjour' }]);
      expect(inFlightLangChanges).toBe(1);
    });

    it('positive: normal get() returns compiled translation for active language and keeps loadingTranslations populated', () => {
      const loader: TranslateLoader = {
        getTranslation: () => of({ HELLO: 'Hello {{name}}' }),
      };
      const translate = createTranslateService(loader);
      translate.use('en_US');

      let text = '';
      translate.get('HELLO', { name: 'World' }).subscribe((v) => (text = String(v)));
      expect(text).toBe('Hello World');
      expect(translate.loadingTranslations).toBeDefined();
    });
  });

  describe('T3_ts_dui-S17-03: TranslationService.loadTranslation stale guard & real await', () => {
    it('negative: rapid changeLang discards stale slower response and preserves latest language', async () => {
      const en$ = new Subject<Record<string, string>>();
      const zh$ = new Subject<Record<string, string>>();
      const http = createHttpStub((url: string) => {
        if (url.includes('/en_US.json')) {
          return en$.asObservable();
        }
        if (url.includes('/zh_CN.json')) {
          return zh$.asObservable();
        }
        return of({});
      });
      const loader = new TranslateLoaderService(http);
      const translate = createTranslateService(loader);
      translate.getBrowserCultureLang = () => 'zh_CN';

      const svc = new TranslationService(translate, loader, []);
      loader.registerProvider('app', 'assets/i18n');

      const emittedLangs: string[] = [];
      translate.onTranslationChange.subscribe((e) => emittedLangs.push(e.lang));

      // Switch to en_US (slow), then immediately switch to zh_CN (fast)
      svc.changeLang('en_US');
      svc.changeLang('zh_CN');

      zh$.next({ KEY: '中文' });
      zh$.complete();
      await Promise.resolve();
      await Promise.resolve();

      expect(translate.currentLang).toBe('zh_CN');
      expect(document.documentElement.getAttribute('lang')).toBe('zh-CN');

      // Now stale en_US resolves late: must NOT revert currentLang or emit en_US
      en$.next({ KEY: 'English' });
      en$.complete();
      await Promise.resolve();
      await Promise.resolve();

      expect(svc.userLang).toBe('zh_CN');
      expect(translate.currentLang).toBe('zh_CN');
      expect(document.documentElement.getAttribute('lang')).toBe('zh-CN');
      expect(emittedLangs).toEqual(['zh_CN']);
    });

    it('negative & positive: await loadTranslation genuinely waits for async Observable completion', async () => {
      const en$ = new Subject<Record<string, string>>();
      const http = createHttpStub(() => en$.asObservable());
      const loader = new TranslateLoaderService(http);
      const translate = createTranslateService(loader);
      translate.getBrowserCultureLang = () => 'en_US';

      const svc = new TranslationService(translate, loader, []);
      loader.registerProvider('app', 'assets/i18n');

      let resolved = false;
      const p = svc.loadTranslation('en_US').then(() => {
        resolved = true;
      });

      await Promise.resolve();
      await Promise.resolve();
      expect(resolved).toBe(false);

      en$.next({ BTN: 'Save' });
      en$.complete();
      await p;

      expect(resolved).toBe(true);
      expect(translate.currentLang).toBe('en_US');
      expect(svc.instant('BTN')).toBe('Save');
    });
  });

  describe('T3_ts_dui-S17-04: TranslationService registers providers before setDefaultLang', () => {
    it('negative: non-default browser language (en_US) still populates defaultLang (zh_CN) for fallback and use("zh_CN")', async () => {
      const requestedUrls: string[] = [];
      const http = createHttpStub((url: string) => {
        requestedUrls.push(url.split('?')[0]);
        if (url.includes('/zh_CN.json')) {
          return of({ COMMON: '通用', ONLY_ZH: '仅中文兜底' });
        }
        if (url.includes('/en_US.json')) {
          return of({ COMMON: 'Common' });
        }
        return throwError(() => ({ status: 404 }));
      });

      const loader = new TranslateLoaderService(http);
      const translate = createTranslateService(loader);
      translate.getBrowserCultureLang = () => 'en_US';

      const svc = new TranslationService(translate, loader, [
        { name: 'app', source: 'assets/i18n' },
      ]);
      await Promise.resolve();
      await Promise.resolve();

      // Default language dictionary must NOT be an empty placeholder {}
      expect(translate.translations['zh_CN']).toEqual({ COMMON: '通用', ONLY_ZH: '仅中文兜底' });
      expect(translate.currentLang).toBe('en_US');
      // Existing key uses en_US; missing key falls back to defaultLang zh_CN
      expect(svc.instant('COMMON')).toBe('Common');
      expect(svc.instant('ONLY_ZH')).toBe('仅中文兜底');

      // Switching directly via use('zh_CN') renders real Chinese dictionary
      svc.use('zh_CN');
      expect(svc.instant('COMMON')).toBe('通用');
      expect(requestedUrls.some((u) => u.endsWith('/app/zh_CN.json'))).toBe(true);
      expect(requestedUrls.some((u) => u.endsWith('/app/en_US.json'))).toBe(true);
    });

    it('positive: providers registered later via addTranslationFolder clear empty defaultLang cache so use("zh_CN") loads real dict', async () => {
      const http = createHttpStub((url: string) => {
        if (url.includes('/zh_CN.json')) {
          return of({ SAVE: '保存' });
        }
        if (url.includes('/en_US.json')) {
          return of({ SAVE: 'Save' });
        }
        return throwError(() => ({ status: 404 }));
      });
      const loader = new TranslateLoaderService(http);
      const translate = createTranslateService(loader);
      translate.getBrowserCultureLang = () => 'en_US';

      const svc = new TranslationService(translate, loader, []);
      svc.addTranslationFolder('app', 'assets/i18n');
      await Promise.resolve();
      await Promise.resolve();

      expect(svc.instant('SAVE')).toBe('Save');

      // Switching to zh_CN must NOT be stuck on empty {} placeholder
      svc.use('zh_CN');
      expect(svc.instant('SAVE')).toBe('保存');
    });
  });

  describe('终审补充：正常现场不能因个别文件缺失或时序变化而坏', () => {
    const cookie = (lang: string) => {
      document.cookie = `localex=${lang}; path=/`;
    };

    it('某个组件包缺英文文件时，仍用其余英文词条，不退回中文', async () => {
      const http = createHttpStub((url: string) => {
        if (url.includes('/dui/en_US.json')) {
          return throwError(() => ({ status: 404 }));
        }
        if (url.includes('/en_US.json')) {
          return of({ SAVE: 'Save' });
        }
        return of({ SAVE: '保存', ONLY_DUI: '仅中文' });
      });
      const loader = new TranslateLoaderService(http);
      const translate = createTranslateService(loader);
      translate.getBrowserCultureLang = () => 'en';
      const svc = new TranslationService(translate, loader, [
        { name: 'app', source: 'i18n' },
        { name: 'dui', source: 'i18n' },
      ]);
      await Promise.resolve();
      expect(translate.currentLang).toBe('en_US');
      expect(svc.instant('SAVE')).toBe('Save');
      expect(svc.instant('ONLY_DUI')).toBe('仅中文');
    });

    for (const lang of ['zh_CN', 'en_US']) it(`${lang}：词典未到时 currentLang 已正确，到达后发 onTranslationChange`, () => {
      cookie(lang);
      const dict$ = new Subject<Record<string, string>>();
      const loader = new TranslateLoaderService(createHttpStub((url) => (url.includes(`/${lang}.json`) ? dict$ : of({}))));
      const translate = createTranslateService(loader);
      const seen: unknown[] = [];
      translate.onTranslationChange.subscribe((e) => seen.push(e));
      const svc = new TranslationService(translate, loader, [{ name: 'app', source: 'i18n' }]);
      expect(translate.currentLang).toBe(lang);
      expect(seen).toEqual([]);
      dict$.next({ SAVE: 'x' });
      dict$.complete();
      expect(seen).toEqual([{ lang, translations: { SAVE: 'x' } }]);
      expect(svc.instant('SAVE')).toBe('x');
    });

    it('词典已缓存时 changeLang 返回后立即取到新语言', () => {
      cookie('zh_CN');
      const loader = new TranslateLoaderService(createHttpStub((url) => of({ SAVE: url.includes('en_US') ? 'Save' : '保存' })));
      const svc = new TranslationService(createTranslateService(loader), loader, [{ name: 'app', source: 'i18n' }]);
      expect(svc.instant('SAVE')).toBe('保存');
      svc.changeLang('en_US');
      expect(svc.instant('SAVE')).toBe('Save');
    });

    it('当前语言加载失败时 get() 不抛错，按现有词典返回', () => {
      const fail$ = new Subject<Record<string, string>>();
      const translate = createTranslateService({ getTranslation: () => fail$ });
      translate.use('fr_FR');
      translate.currentLang = 'fr_FR';
      const seen: unknown[] = [];
      let err: unknown;
      translate.get('SAVE').subscribe({ next: (v) => seen.push(v), error: (e) => (err = e) });
      fail$.error(new Error('down'));
      expect(err).toBeUndefined();
      expect(seen).toEqual(['SAVE']);
    });
  });
});

/**
 * @fileoverview Regression tests for ConfigService.init() APP_INITIALIZER Promise return (Batch D5: S11-04).
 * @zh ConfigService.init() 返回 Promise 以避免 APP_INITIALIZER 竞态的回归测试（批次 D5：S11-04）。
 */

import { ConfigService } from './config.service';
import { ConfigLoader } from './config.loader';
import { initializerFactory } from './config.module';
import { LocalStorageService } from '@dotos1/dui/core/storage';
import { DuiSettings } from './settings';

class DeferredConfigLoader extends ConfigLoader {
  private resolver!: (value: DuiSettings) => void;
  private rejecter!: (reason?: unknown) => void;
  readonly promise: Promise<DuiSettings>;

  constructor() {
    super();
    this.promise = new Promise<DuiSettings>((resolve, reject) => {
      this.resolver = resolve;
      this.rejecter = reject;
    });
  }

  loadSettings(): Promise<DuiSettings> {
    return this.promise;
  }

  resolveWith(settings: DuiSettings): void {
    this.resolver(settings);
  }

  rejectWith(error: unknown): void {
    this.rejecter(error);
  }
}

describe('ConfigService.init() (W5B1-D5: S11-04)', () => {
  function createStoreMock(): LocalStorageService {
    const store = new Map<string, unknown>();
    const svc = Object.create(LocalStorageService.prototype) as LocalStorageService;
    Object.assign(svc, {
      get: (key: string) => store.get(key),
      set: (key: string, value: unknown) => {
        store.set(key, value);
      },
    });
    return svc;
  }

  it('returns a Promise that waits for async loader completion before resolving APP_INITIALIZER', async () => {
    const loader = new DeferredConfigLoader();
    const localStore = createStoreMock();
    const service = new ConfigService(localStore, loader);

    const loadedEvents: DuiSettings[] = [];
    service.onLoad.subscribe((cfg) => loadedEvents.push(cfg));

    const initFn = initializerFactory(service);
    const initPromise = initFn();

    // Must return a Promise (not undefined) so Angular APP_INITIALIZER awaits it
    expect(initPromise).toBeInstanceOf(Promise);

    let settled = false;
    const tracked = initPromise.then(() => {
      settled = true;
    });

    await Promise.resolve();
    expect(settled).toBe(false);
    expect(service.getSettings('authType')).toBeUndefined();

    loader.resolveWith({ authType: 'OAUTH', logLevel: 'info' });
    await tracked;

    expect(settled).toBe(true);
    expect(service.getSettings('authType')).toBe('OAUTH');
    expect(service.getSettings('logLevel')).toBe('info');
    expect(localStore.get('config')).toEqual({ authType: 'OAUTH', logLevel: 'info' });
    expect(loadedEvents.length).toBe(1);
  });

  it('emits onError and settles the returned Promise when loader rejects', async () => {
    const loader = new DeferredConfigLoader();
    const localStore = createStoreMock();
    const service = new ConfigService(localStore, loader);

    const errors: unknown[] = [];
    service.onError.subscribe((err) => errors.push(err));

    const initPromise = service.init();
    expect(initPromise).toBeInstanceOf(Promise);

    const failure = { status: 503, message: 'Service Unavailable' };
    loader.rejectWith(failure);

    const result = await initPromise;
    expect(result).toBeUndefined();
    expect(errors).toEqual([failure]);
  });
});

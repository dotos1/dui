/**
 * @fileoverview Wave 5B-1 Batch D2 regression tests for `FontLoaderService` (T3_ts_dui-S04-01).
 * @zh Wave 5B-1 Batch D2 回归测试：`FontLoaderService`（字体去重缓存、失败回滚、URL 转义与校验）。
 */

import { TranslateService } from '@dotos1/dui/translator';
import { FontLoaderService } from './font-loader.service';

interface FakeFontFaceInstance {
  family: string;
  source: string;
  descriptors: { style?: string; weight?: string };
  load: jasmine.Spy;
}

interface FakeDocumentFonts {
  add: jasmine.Spy;
}

async function expectRejected(promise: Promise<unknown>, expectedMsg?: string): Promise<void> {
  let rejected = false;
  let caught: unknown;
  try {
    await promise;
  } catch (err) {
    rejected = true;
    caught = err;
  }
  expect(rejected).toBe(true);
  if (expectedMsg) {
    const msg = caught instanceof Error ? caught.message : String(caught);
    expect(msg).toContain(expectedMsg);
  }
}

describe('FontLoaderService (W5B1-D2: S04-01)', () => {
  let service: FontLoaderService;
  let createdFaces: FakeFontFaceInstance[];
  let nextLoadBehavior: ((instance: FakeFontFaceInstance) => Promise<FakeFontFaceInstance>) | null;
  let fontFaceCtorSpy: jasmine.Spy;
  let fakeFonts: FakeDocumentFonts;
  let originalFontFace: unknown;
  let originalDocFonts: PropertyDescriptor | undefined;

  beforeEach(() => {
    createdFaces = [];
    nextLoadBehavior = null;
    fakeFonts = { add: jasmine.createSpy('fonts.add') };
    fontFaceCtorSpy = jasmine.createSpy('FontFace').and.callFake(
      (family: string, source: string, descriptors: { style?: string; weight?: string }) => {
        const instance: FakeFontFaceInstance = {
          family,
          source,
          descriptors,
          load: jasmine.createSpy('fontFace.load'),
        };
        const behavior = nextLoadBehavior;
        nextLoadBehavior = null;
        if (behavior) {
          instance.load.and.callFake(() => behavior(instance));
        } else {
          instance.load.and.resolveTo(instance);
        }
        createdFaces.push(instance);
        return instance;
      }
    );

    originalFontFace = Reflect.get(globalThis, 'FontFace');
    Reflect.set(globalThis, 'FontFace', fontFaceCtorSpy);
    originalDocFonts = Object.getOwnPropertyDescriptor(document, 'fonts');
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: fakeFonts,
    });

    service = new FontLoaderService({} as TranslateService, '/api');
  });

  afterEach(() => {
    if (originalFontFace === undefined) {
      Reflect.deleteProperty(globalThis, 'FontFace');
    } else {
      Reflect.set(globalThis, 'FontFace', originalFontFace);
    }
    if (originalDocFonts) {
      Object.defineProperty(document, 'fonts', originalDocFonts);
    } else {
      Reflect.deleteProperty(document, 'fonts');
    }
  });

  it('positive: loads font once, quotes URL safely, adds to document.fonts only after load resolves, and deduplicates sequential & concurrent calls', async () => {
    let resolveLoad!: (face: FakeFontFaceInstance) => void;
    nextLoadBehavior = () => new Promise<FakeFontFaceInstance>((res) => { resolveLoad = res; });

    const p1 = service.loadFonts('MyIcons', '/assets/fonts/my "icon"(1).woff2', 700);
    const p2 = service.loadFonts('MyIcons', '/assets/fonts/my "icon"(1).woff2', 700);

    // Concurrent calls share the exact same Promise and construct only one FontFace
    expect(p1).toBe(p2);
    expect(fontFaceCtorSpy).toHaveBeenCalledTimes(1);
    expect(createdFaces[0].source).toBe('url("/assets/fonts/my \\"icon\\"(1).woff2")');
    // Must NOT add to document.fonts before load() finishes
    expect(fakeFonts.add).not.toHaveBeenCalled();

    resolveLoad(createdFaces[0]);
    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1 as unknown).toBe(createdFaces[0]);
    expect(r2 as unknown).toBe(createdFaces[0]);
    expect(fakeFonts.add).toHaveBeenCalledTimes(1);
    expect(fakeFonts.add).toHaveBeenCalledWith(createdFaces[0]);
    expect(service.fontSet.has('MyIcons')).toBe(true);

    // Subsequent call hits cache and returns the same FontFace contract (not Promise<string>)
    const r3 = await service.loadFonts('MyIcons', '/assets/fonts/my "icon"(1).woff2', 700);
    expect(r3 as unknown).toBe(createdFaces[0]);
    expect(fontFaceCtorSpy).toHaveBeenCalledTimes(1);
    expect(fakeFonts.add).toHaveBeenCalledTimes(1);
  });

  it('negative: failed load does NOT pollute document.fonts or cache, and allows subsequent retry to succeed', async () => {
    nextLoadBehavior = () => Promise.reject(new Error('network error'));

    await expectRejected(service.loadFonts('RetryFont', '/assets/retry.woff2', 400), 'network error');
    expect(fakeFonts.add).not.toHaveBeenCalled();
    expect(service.fontSet.has('RetryFont')).toBe(false);

    // Retry succeeds cleanly
    const loaded = await service.loadFonts('RetryFont', '/assets/retry.woff2', 400);
    expect(loaded as unknown).toBe(createdFaces[1]);
    expect(fontFaceCtorSpy).toHaveBeenCalledTimes(2);
    expect(fakeFonts.add).toHaveBeenCalledTimes(1);
    expect(service.fontSet.has('RetryFont')).toBe(true);
  });

  it('negative: rejects unsafe URLs (javascript:, data:, protocol-relative //, control chars) without constructing FontFace', async () => {
    const unsafeUrls = [
      'javascript:alert(1)',
      'data:font/woff2;base64,AAAA',
      '//attacker.example/evil.woff2',
      '/assets/font.woff2\nbackground:red',
      '',
    ];
    for (const badUrl of unsafeUrls) {
      await expectRejected(service.loadFonts('BadFont', badUrl, 700));
    }
    expect(fontFaceCtorSpy).not.toHaveBeenCalled();
    expect(fakeFonts.add).not.toHaveBeenCalled();
  });
});

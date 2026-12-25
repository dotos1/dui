/**
 * @fileoverview Regression tests for VirtualLayout.createLayoutManagerConstructorParameters gl-window key validation (W5D-U2 / T3_ts_dui-S08-04).
 * @zh VirtualLayout 校验 gl-window 查询参数键前缀以防止任意 localStorage 删除的回归测试（W5D-U2 / T3_ts_dui-S08-04）。
 */

import { TranslateService } from '@dotos1/dui/translator';
import { LayoutConfig } from './config/config';
import { ResolvedLayoutConfig } from './config/resolved-config';

declare const jest: {
  isolateModules(fn: () => void): void;
};

declare function require(id: string): VirtualLayoutModule;

interface VirtualLayoutModule {
  VirtualLayout: {
    createLayoutManagerConstructorParameters(
      configOrOptionalContainer: LayoutConfig | HTMLElement | undefined
    ): {
      constructorOrSubWindowLayoutConfig: LayoutConfig | undefined;
      isSubWindow: boolean;
      containerElement: HTMLElement | undefined;
    };
  };
}

function runWithQuery(query: string, fallbackConfig?: LayoutConfig): {
  constructorOrSubWindowLayoutConfig: LayoutConfig | undefined;
  isSubWindow: boolean;
  containerElement: HTMLElement | undefined;
} {
  window.history.replaceState({}, '', query ? `/${query}` : '/');
  let output: {
    constructorOrSubWindowLayoutConfig: LayoutConfig | undefined;
    isSubWindow: boolean;
    containerElement: HTMLElement | undefined;
  } = {
    constructorOrSubWindowLayoutConfig: undefined,
    isSubWindow: false,
    containerElement: undefined
  };

  jest.isolateModules(() => {
    const mod = require('./virtual-layout');
    output = mod.VirtualLayout.createLayoutManagerConstructorParameters(fallbackConfig);
  });

  return output;
}

describe('VirtualLayout.createLayoutManagerConstructorParameters (W5D-U2 / T3_ts_dui-S08-04)', () => {
  afterEach(() => {
    localStorage.clear();
    window.history.replaceState({}, '', '/');
  });

  it('loads and consumes localStorage config for a valid gl-window-config-* key', () => {
    const storageKey = 'gl-window-config-1a2b3c4d';
    const translator = {
      instant: (key: string): string => key
    } as TranslateService;
    const resolved = LayoutConfig.resolve(translator, { root: { type: 'row', content: [] } });
    const minified = ResolvedLayoutConfig.minifyConfig(resolved);
    localStorage.setItem(storageKey, JSON.stringify(minified));

    const params = runWithQuery(`?gl-window=${storageKey}`);
    expect(params.isSubWindow).toBe(true);
    expect(params.constructorOrSubWindowLayoutConfig).toBeDefined();
    expect(localStorage.getItem(storageKey)).toBeNull();
  });

  it('ignores malicious gl-window query values and preserves sensitive localStorage entries', () => {
    localStorage.setItem('access_token', 'secret-jwt-token');
    localStorage.setItem('gl-window-config-', 'should-not-delete');
    localStorage.setItem('gl-window-config-../secret', 'should-not-delete');
    localStorage.setItem('gl-window-config-bad space', 'should-not-delete');

    const fallback: LayoutConfig = { root: { type: 'column', content: [] } };
    const maliciousKeys = [
      'access_token',
      'gl-window-config-',
      'gl-window-config-../secret',
      'gl-window-config-bad%20space',
      'nonexistent_key'
    ];

    for (const key of maliciousKeys) {
      const params = runWithQuery(`?gl-window=${key}`, fallback);
      expect(params.isSubWindow).toBe(false);
      expect(params.constructorOrSubWindowLayoutConfig).toBe(fallback);
    }

    expect(localStorage.getItem('access_token')).toBe('secret-jwt-token');
    expect(localStorage.getItem('gl-window-config-')).toBe('should-not-delete');
    expect(localStorage.getItem('gl-window-config-../secret')).toBe('should-not-delete');
    expect(localStorage.getItem('gl-window-config-bad space')).toBe('should-not-delete');
  });

  it('still throws Null gl-window Config when a valid gl-window-config-* key is missing in localStorage', () => {
    expect(() => runWithQuery('?gl-window=gl-window-config-missing123')).toThrowError('Null gl-window Config');
  });
});

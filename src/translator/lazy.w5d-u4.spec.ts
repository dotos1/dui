/**
 * @fileoverview Regression tests for i18nLazy Proxy invariants on arrays and objects (Wave 5D Stage 1 Batch dui-u4, Item T3_ts_dui-S17-05).
 * @zh i18nLazy 代理数组与对象时的 Proxy 不变式回归测试（Wave 5D Stage 1 Batch dui-u4，缺陷 T3_ts_dui-S17-05）。
 */

import { Injector } from '@angular/core';
import { ServiceLocator } from '@dotos1/dui/core/services';
import { TranslationService } from './translation.service';
import { i18nLazy } from './lazy';

describe('i18nLazy (Wave 5D dui-u4 / T3_ts_dui-S17-05)', () => {
  let prevInjector: Injector | undefined;

  beforeEach(() => {
    prevInjector = ServiceLocator.injector;
  });

  afterEach(() => {
    ServiceLocator.injector = prevInjector;
  });

  it('satisfies ECMAScript [[GetOwnProperty]] invariants for proxied arrays across Object.keys/values/entries/assign/spread', () => {
    const arr = i18nLazy(() => [
      { id: 'home', title: 'Home' },
      { id: 'settings', title: 'Settings' },
    ]);

    expect(Array.isArray(arr)).toBe(true);
    expect(arr.length).toBe(2);

    // 关键回归：length 属性在目标 [] 上为 configurable: false，以下操作绝不能抛出 TypeError
    const lengthDesc = Object.getOwnPropertyDescriptor(arr, 'length');
    expect(lengthDesc).toBeDefined();
    expect(lengthDesc?.configurable).toBe(false);
    expect(lengthDesc?.value).toBe(2);

    expect(Object.keys(arr)).toEqual(['0', '1']);
    expect(Object.values(arr)).toEqual([
      { id: 'home', title: 'Home' },
      { id: 'settings', title: 'Settings' },
    ]);
    expect(Object.entries(arr)).toEqual([
      ['0', { id: 'home', title: 'Home' }],
      ['1', { id: 'settings', title: 'Settings' }],
    ]);
    const assigned = Object.assign<Record<string, unknown>, object>({}, arr);
    expect(assigned).toEqual({
      0: { id: 'home', title: 'Home' },
      1: { id: 'settings', title: 'Settings' },
    });
    const spread: Record<string, unknown> = { ...(arr as object) };
    expect(spread).toEqual({
      0: { id: 'home', title: 'Home' },
      1: { id: 'settings', title: 'Settings' },
    });
    expect([...arr]).toEqual([
      { id: 'home', title: 'Home' },
      { id: 'settings', title: 'Settings' },
    ]);
    expect(JSON.parse(JSON.stringify(arr))).toEqual([
      { id: 'home', title: 'Home' },
      { id: 'settings', title: 'Settings' },
    ]);
  });

  it('recomputes proxied array when active language changes and preserves invariants for empty/dynamic lengths', () => {
    let lang = 'zh_CN';
    const fakeService = {
      translate: {
        get currentLang(): string {
          return lang;
        },
      },
    };
    ServiceLocator.injector = Injector.create({
      providers: [{ provide: TranslationService, useValue: fakeService }],
    });

    const menus = i18nLazy(() =>
      lang === 'zh_CN' ? ['首页', '报表', '系统'] : ['Home', 'Reports']
    );

    expect(Object.keys(menus)).toEqual(['0', '1', '2']);
    expect(Object.getOwnPropertyDescriptor(menus, 'length')?.value).toBe(3);
    expect(Object.getOwnPropertyDescriptor(menus, 'length')?.configurable).toBe(false);

    lang = 'en_US';
    expect(Object.keys(menus)).toEqual(['0', '1']);
    expect(Object.values(menus)).toEqual(['Home', 'Reports']);
    expect(Object.getOwnPropertyDescriptor(menus, 'length')?.value).toBe(2);
    expect(Object.getOwnPropertyDescriptor(menus, 'length')?.configurable).toBe(false);
  });

  it('handles non-configurable properties on proxied plain objects without violating Proxy invariants', () => {
    const obj = i18nLazy(() => {
      const target: Record<string, string> = {};
      Object.defineProperty(target, 'fixed', {
        value: 'constant',
        enumerable: true,
        configurable: false,
        writable: false,
      });
      return target;
    });

    expect(Object.keys(obj)).toEqual(['fixed']);
    expect(Object.getOwnPropertyDescriptor(obj, 'fixed')?.configurable).toBe(true);
    expect({ ...obj }).toEqual({ fixed: 'constant' });
  });
});

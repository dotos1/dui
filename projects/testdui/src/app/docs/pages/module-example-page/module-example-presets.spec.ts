/**
 * @fileoverview Module `projects/testdui/src/app/docs/pages/module-example-page/module-example-presets.spec.ts` verifying that scenario preset text follows the active language.
 * @zh 模块文件 `projects/testdui/src/app/docs/pages/module-example-page/module-example-presets.spec.ts`，验证交互示例场景预设文案随当前语言切换（T3）。
 */

import { Injector } from '@angular/core';
import { ServiceLocator } from '@dotos1/dui/core/services';
import { TranslationService } from '@dotos1/dui/translator';
import { MODULE_SCENARIO_PRESETS, resolveModuleScenarioPreset } from './module-example-presets';

/** 测试用语言表：只放被断言到的键，其余键取不到时返回键本身（与真实 t() 行为一致） */
const DICT: Record<string, Record<string, string>> = {
  zh_CN: {
    'PRESETS.common/animations.title': '预置动画触发器演练场 (duiAnimations)',
    'PRESETS.common/animations.actions.play.label': '播放当前动画',
    'PRESETS.ux/query-builder.options.0': 'AND (全部满足)',
    'PRESETS._default.title': '{{importPath}} 可交互示例工作台',
  },
  en_US: {
    'PRESETS.common/animations.title': 'Built-in animation trigger playground (duiAnimations)',
    'PRESETS.common/animations.actions.play.label': 'Play current animation',
    'PRESETS.ux/query-builder.options.0': 'AND (all must match)',
    'PRESETS._default.title': '{{importPath}} interactive demo workbench',
  },
};

describe('module-example-presets 文案随语言切换', () => {
  const state = { lang: 'zh_CN' };
  let saved: Injector | undefined;

  beforeAll(() => {
    saved = ServiceLocator.injector;
    const fake = {
      translate: {
        get currentLang(): string {
          return state.lang;
        },
      },
      instant(key: string, params?: Record<string, string>): string {
        const raw = DICT[state.lang]?.[key];
        if (raw === undefined) {
          return key;
        }
        return raw.replace(/\{\{(\w+)\}\}/g, (_m, name: string) => params?.[name] ?? '');
      },
    };
    ServiceLocator.injector = Injector.create({ providers: [{ provide: TranslationService, useValue: fake }] });
  });

  afterAll(() => {
    ServiceLocator.injector = saved;
  });

  it('zh_CN 下与原中文逐字一致', () => {
    state.lang = 'zh_CN';
    expect(MODULE_SCENARIO_PRESETS['common/animations'].title).toBe('预置动画触发器演练场 (duiAnimations)');
    expect(MODULE_SCENARIO_PRESETS['common/animations'].actions[0].label).toBe('播放当前动画');
  });

  it('切到 en_US 后 title 变为英文，API 名保留', () => {
    state.lang = 'en_US';
    const title = MODULE_SCENARIO_PRESETS['common/animations'].title;
    expect(title).toBe('Built-in animation trigger playground (duiAnimations)');
    expect(/[\u4e00-\u9fff]/.test(title)).toBeFalse();
  });

  it('选项的前缀关键字（逻辑判断依据）在各语言下不变', () => {
    for (const lang of ['zh_CN', 'en_US']) {
      state.lang = lang;
      expect(MODULE_SCENARIO_PRESETS['ux/query-builder'].options[0].startsWith('AND')).toBeTrue();
    }
  });

  it('未登记模块的兜底预设带 importPath 且随语言变化', () => {
    state.lang = 'zh_CN';
    expect(resolveModuleScenarioPreset('util', 'nope', '@dotos1/dui/util/nope').title).toBe('@dotos1/dui/util/nope 可交互示例工作台');
    state.lang = 'en_US';
    expect(resolveModuleScenarioPreset('util', 'nope', '@dotos1/dui/util/nope').title).toBe('@dotos1/dui/util/nope interactive demo workbench');
  });
});

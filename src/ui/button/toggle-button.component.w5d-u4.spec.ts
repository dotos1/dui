/**
 * @fileoverview Regression tests for ToggleButtonComponent SVG icon URL validation and colon parsing (Wave 5D Stage 1 Batch dui-u4, Item T3_ts_dui-S18-09).
 * @zh ToggleButtonComponent SVG 图标 URL 白名单校验与冒号切分回归测试（Wave 5D Stage 1 Batch dui-u4，缺陷 T3_ts_dui-S18-09）。
 */

import { ChangeDetectorRef, Injector } from '@angular/core';
import { MatIconRegistry } from '@angular/material/icon';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ToggleButtonComponent } from './toggle-button.component';

interface ToggleItem {
  icon?: string;
  iconType?: string;
  svgIcon?: string;
}

interface ToggleHarness {
  config: Record<string, unknown>;
  items: ToggleItem[];
  matIconRegistry: Pick<MatIconRegistry, 'addSvgIcon'>;
  domSanitizer: Pick<DomSanitizer, 'bypassSecurityTrustResourceUrl'>;
  initFieldExpression: (cfg: unknown) => void;
  ngOnInit(): void;
}

function createToggleHarness(items: ToggleItem[]): {
  comp: ToggleHarness;
  addSvgIconSpy: jasmine.Spy;
  bypassSpy: jasmine.Spy;
} {
  const addSvgIconSpy = jasmine.createSpy('addSvgIcon');
  const bypassSpy = jasmine
    .createSpy('bypassSecurityTrustResourceUrl')
    .and.callFake((url: string): SafeResourceUrl => url);

  const comp: ToggleHarness = Object.create(ToggleButtonComponent.prototype);
  comp.config = {};
  comp.items = items;
  comp.matIconRegistry = { addSvgIcon: addSvgIconSpy };
  comp.domSanitizer = { bypassSecurityTrustResourceUrl: bypassSpy };
  comp.initFieldExpression = jasmine.createSpy('initFieldExpression');

  // 显式确保构造函数原型依赖类型在测试文件中被正确引用（无未使用导入）
  expect(ChangeDetectorRef).toBeDefined();
  expect(Injector).toBeDefined();

  return { comp, addSvgIconSpy, bypassSpy };
}

describe('ToggleButtonComponent.ngOnInit SVG icon security (Wave 5D dui-u4 / T3_ts_dui-S18-09)', () => {
  it('registers allowlisted relative and same-origin static SVG assets without truncating colons in URLs', () => {
    const origin = window.location.origin && window.location.origin !== 'null'
      ? window.location.origin
      : 'http://localhost';
    const sameOriginUrl = `${origin}/assets/svgicon/account/account.svg`;
    const items: ToggleItem[] = [
      { icon: 'SVG:rel-home:assets/svgicon/home.svg' },
      { icon: 'SVG:abs-home:/assets/svgicon/home.svg' },
      { icon: `SVG:same-origin:${sameOriginUrl}` },
      { icon: 'SVG:pre-registered-name' },
      { icon: 'FONT:settings' },
    ];

    const { comp, addSvgIconSpy, bypassSpy } = createToggleHarness(items);
    comp.ngOnInit();

    expect(bypassSpy).toHaveBeenCalledTimes(3);
    expect(bypassSpy.calls.argsFor(0)).toEqual(['assets/svgicon/home.svg']);
    expect(bypassSpy.calls.argsFor(1)).toEqual(['/assets/svgicon/home.svg']);
    // 关键回归：使用 indexOf(':') 切分后完整保留含冒号的同源 URL，不再截断成 'http'
    expect(bypassSpy.calls.argsFor(2)).toEqual([sameOriginUrl]);

    expect(addSvgIconSpy).toHaveBeenCalledTimes(3);
    expect(addSvgIconSpy.calls.argsFor(0)).toEqual(['rel-home', 'assets/svgicon/home.svg']);
    expect(addSvgIconSpy.calls.argsFor(1)).toEqual(['abs-home', '/assets/svgicon/home.svg']);
    expect(addSvgIconSpy.calls.argsFor(2)).toEqual(['same-origin', sameOriginUrl]);

    expect(items[0].iconType).toBe('SVG');
    expect(items[0].svgIcon).toBe('rel-home');
    expect(items[2].iconType).toBe('SVG');
    expect(items[2].svgIcon).toBe('same-origin');
    expect(items[3].iconType).toBe('SVG');
    expect(items[3].svgIcon).toBe('pre-registered-name');
    expect(items[4].iconType).toBe('FONT');
    expect(items[4].icon).toBe('settings');
  });

  it('rejects cross-origin, javascript:, data:, protocol-relative, traversal, query, and non-asset SVG URLs', () => {
    const maliciousIcons = [
      'SVG:evil-ext:https://evil.example/assets/xss.svg',
      'SVG:evil-http:http://attacker.invalid/assets/xss.svg',
      'SVG:evil-proto://evil.example/assets/xss.svg',
      'SVG:evil-js:javascript:alert(1)',
      'SVG:evil-data:data:image/svg+xml,<svg onload=alert(1)/>',
      'SVG:evil-traversal:/assets/../secret.svg',
      'SVG:evil-encoded:/assets/%2e%2e/secret.svg',
      'SVG:evil-backslash:/assets\\svg\\xss.svg',
      'SVG:evil-nonasset:/api/files/uploaded.svg',
      'SVG:evil-query:/assets/icon.svg?inject=1',
      'SVG:evil-hash:/assets/icon.svg#frag',
      'SVG:evil-non-svg:/assets/icon.png',
      'SVG:evil-ctrl:/assets/icon.svg\n',
      'SVG::/assets/icon.svg',
      'SVG:empty-url:',
    ];
    const items: ToggleItem[] = maliciousIcons.map((icon) => ({ icon }));

    const { comp, addSvgIconSpy, bypassSpy } = createToggleHarness(items);
    comp.ngOnInit();

    expect(bypassSpy).not.toHaveBeenCalled();
    expect(addSvgIconSpy).not.toHaveBeenCalled();
    for (const item of items) {
      expect(item.icon).toBe('');
      expect(item.svgIcon).toBeUndefined();
      expect(item.iconType).toBeUndefined();
    }
  });
});

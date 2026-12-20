import { LocalStorageService } from '@dotos1/dui/core/storage';
import { ThemeService } from '../theme.service';
import { matFormFieldTheme } from './mat-themes';

/** 把 `rgba(r,g,b,a)` / `#rrggbb` 压在不透明底色上，得到不透明 RGB。 */
function flatten(color: string, backdrop: [number, number, number]): [number, number, number] {
  const hex = /^#([0-9a-f]{6})$/i.exec(color.trim());
  if (hex) {
    const n = parseInt(hex[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const m = /rgba?\(([^)]+)\)/.exec(color);
  if (!m) {
    throw new Error('无法解析颜色：' + color);
  }
  const p = m[1].split(',').map((v) => parseFloat(v));
  const a = p.length > 3 ? p[3] : 1;
  return [0, 1, 2].map((i) => Math.round(p[i] * a + backdrop[i] * (1 - a))) as [number, number, number];
}

function luminance(rgb: [number, number, number]): number {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a: [number, number, number], b: [number, number, number]): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

describe('matFormFieldTheme 浮动标签对比度', () => {
  let service: ThemeService;

  beforeEach(() => {
    localStorage.clear();
    service = new ThemeService(new LocalStorageService({ prefix: 'dui-test-label', storageType: 'localStorage' }));
  });

  // 填充层最坏情况：浅色下登录页实测 #e4e4e4；深色下取比卡片更亮的 #3a3a3a。
  const cases: Array<['light' | 'dark', [number, number, number]]> = [
    ['light', [0xe4, 0xe4, 0xe4]],
    ['dark', [0x3a, 0x3a, 0x3a]]
  ];

  for (const [mode, backdrop] of cases) {
    it(`${mode}：filled / outlined 的常态、悬停、聚焦标签色对比度 >= 4.5`, () => {
      const rules = matFormFieldTheme(service.getThemeByType(mode)) as Record<string, Record<string, string>>;
      const tokens = rules['.mat-mdc-form-field'];
      const names = Object.keys(tokens).filter((k) => k.endsWith('label-text-color'));
      expect(names.length).toBe(6);
      for (const name of names) {
        expect(ratio(flatten(tokens[name], backdrop), backdrop)).toBeGreaterThanOrEqual(4.5);
      }
    });
  }

  it('不再把聚焦标签写成主色 color-mix', () => {
    const rules = matFormFieldTheme(service.getThemeByType('light')) as Record<string, Record<string, string>>;
    expect(rules['.mat-mdc-form-field']['--mat-form-field-filled-focus-label-text-color']).not.toContain('color-mix');
  });
});

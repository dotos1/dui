import * as fs from 'fs';
import * as path from 'path';

// RTL 收尾（4280）：菜单快捷键要整体按 LTR 显示；图标在 RTL 页面里不能再被 `direction: ltr` 带偏逻辑边距。
// 两处都是模板 / 样式层面的约定，这里读源码锁住，防止后续改动丢掉。
const SRC = path.resolve(__dirname, '../..');
const read = (rel: string) => fs.readFileSync(path.join(SRC, rel), 'utf8');

describe('RTL：菜单快捷键与图标方向', () => {
  const templates = [
    'ui/menu/menu-item.component.html',
    'ui/context-menu/context-menu-item.component.html',
    'ui/context-menu/context-menu.component.html',
    'ui/color-button/color-button.html',
  ];

  for (const rel of templates) {
    it(`${rel}：每个渲染快捷键文本的 span 都带 dir="ltr"`, () => {
      const html = read(rel);
      const spans = html.match(/<span\b[^>]*>\s*\{\{\s*[\w.]+\.shortcut\s*\|\s*translate\s*\}\}/g) ?? [];
      expect(spans.length).toBeGreaterThan(0);
      for (const s of spans) {
        expect(s).toContain('dir="ltr"');
      }
    });
  }

  it('_font.scss：只在根元素 dir="rtl" 时让 .material-icons 继承父级方向并隔离', () => {
    const scss = read('theming/dui/font/_font.scss');
    expect(scss).toMatch(/html\[dir='rtl'\] \.material-icons \{\s*direction: inherit;\s*unicode-bidi: isolate;\s*\}/);
    // LTR 页面保持原样：基础规则里的 direction: ltr 不删
    expect(scss).toMatch(/\.material-icons \{[^}]*direction: ltr;/);
  });
});

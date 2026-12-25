/**
 * @fileoverview Regression tests for Wave 5D dui-u3 S10-10: SplitComponent.refreshStyle empty class & disabled/uninitialized state handling.
 * @zh Wave 5D dui-u3 S10-10 回归测试：验证 `SplitComponent` 在 `disabled=true`、`direction` 未初始化及缺失子节点时不向 `addClass` 传入空串并正确清理旧方向类。
 */

import { ElementRef, Renderer2 } from '@angular/core';
import { SplitComponent } from './split.component';

function createDomBackedRenderer(): {
  renderer: Renderer2;
  addClassCalls: Array<{ el: HTMLElement; cls: string }>;
  removeClassCalls: Array<{ el: HTMLElement; cls: string }>;
} {
  const addClassCalls: Array<{ el: HTMLElement; cls: string }> = [];
  const removeClassCalls: Array<{ el: HTMLElement; cls: string }> = [];

  const partial: Partial<Renderer2> = {
    setStyle(el: HTMLElement, style: string, value: string | number): void {
      el.style.setProperty(style, String(value));
    },
    removeStyle(el: HTMLElement, style: string): void {
      el.style.removeProperty(style);
    },
    addClass(el: HTMLElement, name: string): void {
      addClassCalls.push({ el, cls: name });
      // 使用浏览器原生 DOMTokenList.add：传入空字符串或空白会确定性抛出 SyntaxError DOMException
      el.classList.add(name);
    },
    removeClass(el: HTMLElement, name: string): void {
      removeClassCalls.push({ el, cls: name });
      el.classList.remove(name);
    },
  };

  return {
    renderer: partial as Renderer2,
    addClassCalls,
    removeClassCalls,
  };
}

describe('SplitComponent.refreshStyle (W5D dui-u3 S10-10)', () => {
  it('positive: 正常在 row 与 column 之间切换方向类与光标，且清理旧类', () => {
    const host = document.createElement('div');
    const span = document.createElement('span');
    span.className = 'Resizer';
    host.appendChild(span);

    const { renderer } = createDomBackedRenderer();
    const comp = new SplitComponent(new ElementRef(host), renderer);

    comp.size = 6;
    comp.color = '#cccccc';
    comp.direction = 'row';

    expect(span.classList.contains('vertical')).toBe(true);
    expect(span.classList.contains('horizontal')).toBe(false);
    expect(host.style.cursor).toBe('col-resize');

    comp.direction = 'column';

    expect(span.classList.contains('horizontal')).toBe(true);
    expect(span.classList.contains('vertical')).toBe(false);
    expect(host.style.cursor).toBe('row-resize');
  });

  it('negative: disabled=true 时不调用 addClass(span, "") 触发 DOMException，且移除旧方向类并设为 default 光标', () => {
    const host = document.createElement('div');
    const span = document.createElement('span');
    span.className = 'Resizer';
    host.appendChild(span);

    const { renderer, addClassCalls } = createDomBackedRenderer();
    const comp = new SplitComponent(new ElementRef(host), renderer);

    comp.direction = 'row';
    addClassCalls.length = 0;

    expect(() => {
      comp.disabled = true;
    }).not.toThrow();

    expect(addClassCalls.length).toBe(0);
    expect(span.classList.contains('vertical')).toBe(false);
    expect(span.classList.contains('horizontal')).toBe(false);
    expect(host.style.cursor).toBe('default');

    // 取消禁用后应恢复对应方向类
    comp.disabled = false;
    expect(span.classList.contains('vertical')).toBe(true);
    expect(host.style.cursor).toBe('col-resize');
  });

  it('negative: direction 未初始化时触发 size/color/disabled=false 不传入空串或 undefined 给 addClass', () => {
    const host = document.createElement('div');
    const span = document.createElement('span');
    host.appendChild(span);

    const { renderer, addClassCalls } = createDomBackedRenderer();
    const comp = new SplitComponent(new ElementRef(host), renderer);

    expect(() => {
      comp.size = 4;
      comp.color = '';
      comp.disabled = false;
    }).not.toThrow();

    expect(addClassCalls.length).toBe(0);
    expect(host.style.cursor).toBe('');
  });

  it('negative: host 缺少子 span 元素时调用 refreshStyle 不抛出空指针异常', () => {
    const host = document.createElement('div');
    const { renderer, addClassCalls } = createDomBackedRenderer();
    const comp = new SplitComponent(new ElementRef(host), renderer);

    expect(() => {
      comp.direction = 'row';
      comp.disabled = true;
    }).not.toThrow();

    expect(addClassCalls.length).toBe(0);
    expect(host.style.cursor).toBe('default');
  });
});

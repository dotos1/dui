import { discardPeriodicTasks, fakeAsync, tick } from '@angular/core/testing';
import { ComponentContainer } from './dock-layout/container/component-container';
import { Splitter } from './dock-layout/controls/splitter';
import { LayoutManager } from './dock-layout/layout-manager';
import { DragListener } from './dock-layout/utils/drag-listener';
import { cancelScroll, scroll } from './gridster/gridsterScroll.service';
import { GridsterComponentInterface } from './gridster/gridster.interface';
import { AbstractPanel as LayoutAbstractPanel } from './layout/component/abstract.panel';
import { LayoutComponent } from './layout/component/layout.component';
import { AbstractPanel } from './panel/abstract.panel';

function call(proto: object, name: string, self: object, ...args: unknown[]): unknown {
  return Reflect.apply(Reflect.get(proto, name), self, args);
}

describe('Wave6 container 加固', () => {
  function setSize(height: number) {
    const row = { isColumn: true, isRow: false, contentItems: [] as object[], updateSize: jasmine.createSpy('updateSize') };
    const stack = { isColumn: false, isRow: false, parent: row, size: 50 };
    const other = { size: 50 };
    row.contentItems.push(stack, other);
    const ok = call(ComponentContainer.prototype, 'setSize', { _parent: stack, width: 0, height }, 10, 100);
    return { ok, stack, other };
  }

  it('当前尺寸为 0 时 setSize 返回 false，不写入 NaN', () => {
    const { ok, stack, other } = setSize(0);
    expect(ok).toBe(false);
    expect([stack.size, other.size]).toEqual([50, 50]);
  });

  it('正常尺寸下 setSize 照常换算', () => {
    const { ok, stack, other } = setSize(200);
    expect(ok).toBe(true);
    expect([stack.size, other.size]).toEqual([25, 75]);
  });

  it('Splitter.destroy 释放拖拽监听', () => {
    const destroy = spyOn(DragListener.prototype, 'destroy').and.callThrough();
    new Splitter(true, 5, 10).destroy();
    expect(destroy).toHaveBeenCalledTimes(1);
  });

  it('addItemAtStack 找不到目标栈时返回 undefined', () => {
    const self = { _groundItem: {}, findFirstStackComponentItemById: () => undefined };
    expect(call(LayoutManager.prototype, 'addItemAtStack', self, {}, 'no-such')).toBeUndefined();
  });

  it('gridster 自动滚动到边界时仍滚到头并更新位置，然后停止', fakeAsync(() => {
    let top = 5;
    const el = {
      offsetWidth: 100, offsetHeight: 100, scrollLeft: 0,
      get scrollTop() { return top; },
      set scrollTop(v: number) { top = Math.max(0, v); },
    };
    const gridster: Partial<Record<keyof GridsterComponentInterface, unknown>> = { el, $options: { scrollSensitivity: 10, scrollSpeed: 20, disableScrollHorizontal: true } };
    const calculate = jasmine.createSpy('calculate');
    scroll(gridster as GridsterComponentInterface, 0, 5, 10, 10,
      { clientY: 0 } as MouseEvent, { clientX: 0, clientY: 10 }, calculate);
    tick(200);
    expect(top).toBe(0);
    expect(calculate).toHaveBeenCalledTimes(1);
    cancelScroll();
    discardPeriodicTasks();
  }));

  for (const [name, type] of [
    ['panel/AbstractPanel', AbstractPanel],
    ['layout/AbstractPanel', LayoutAbstractPanel],
    ['layout/LayoutComponent', LayoutComponent],
  ] as const) {
    it(`${name}.remove 视图不在容器里时不删末尾视图`, () => {
      const base = Object.getPrototypeOf(type.prototype) as object;
      spyOn(base as Record<'remove', () => unknown>, 'remove').and.returnValue({ reference: { hostView: {} } });
      let index = -1;
      const viewContainer = { indexOf: () => index, remove: jasmine.createSpy('remove') };
      call(type.prototype, 'remove', { viewContainer }, 'x');
      expect(viewContainer.remove).not.toHaveBeenCalled();
      index = 0;
      call(type.prototype, 'remove', { viewContainer }, 'x');
      expect(viewContainer.remove).toHaveBeenCalledWith(0);
    });
  }
});

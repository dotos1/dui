/**
 * @fileoverview Regression tests for Container.addConfiguredItems, remove/doRemove null safety, and insert view mounting (W5B1-D3 / T3_ts_dui-S08-07).
 * @zh Container.addConfiguredItems、remove/doRemove 空安全及 insert 视图挂载回归测试（W5B1-D3 / T3_ts_dui-S08-07）。
 */

import { ChangeDetectorRef, ComponentRef, ViewContainerRef, ViewRef } from '@angular/core';
import { ComponentBase } from '@dotos1/dui/core';
import { MixedCollection } from '@dotos1/dui/core/cache';
import { Container } from './container.main';

class TestContainer extends Container {
  public invokeAddConfiguredItems(): void {
    this.addConfiguredItems();
  }
}

function fakeDetectRef(): ChangeDetectorRef {
  return jasmine.createSpyObj<ChangeDetectorRef>('ChangeDetectorRef', ['detectChanges', 'markForCheck', 'detach', 'reattach']);
}

function makeChild(id: string): ComponentBase {
  const child = new ComponentBase(fakeDetectRef());
  child.id = id;
  const hostView = jasmine.createSpyObj<ViewRef>('ViewRef', ['destroy']);
  child.reference = jasmine.createSpyObj<ComponentRef<ComponentBase>>('ComponentRef', ['destroy'], { hostView });
  return child;
}

describe('Container (W5B1-D3 / T3_ts_dui-S08-07)', () => {
  it('addConfiguredItems preserves existing MixedCollection instead of deleting this.items', () => {
    const container = new TestContainer(null, fakeDetectRef());
    container.viewContainer = jasmine.createSpyObj<ViewContainerRef>('ViewContainerRef', ['insert']);

    const child = makeChild('c1');
    container.add(child);
    expect(container.items instanceof MixedCollection).toBe(true);
    expect(container.items.getCount()).toBe(1);

    // Re-running addConfiguredItems when items is already a MixedCollection must NOT delete it
    container.invokeAddConfiguredItems();
    expect(container.items instanceof MixedCollection).toBe(true);
    expect(container.items.get('c1')).toBe(child);
  });

  it('重新 init 清空视图容器后，旧子项集合一并清掉，再 add 从第 0 个位置开始', () => {
    const container = new TestContainer(null, fakeDetectRef());
    const views: ViewRef[] = [];
    const vc = jasmine.createSpyObj<ViewContainerRef>('ViewContainerRef', ['insert']);
    Object.defineProperty(vc, 'length', { get: () => views.length });
    vc.insert.and.callFake((v: ViewRef, idx?: number) => {
      expect(idx).toBeLessThanOrEqual(views.length);
      views.splice(idx ?? views.length, 0, v);
      return v;
    });
    container.viewContainer = vc;
    container.add(makeChild('old'));
    container.invokeAddConfiguredItems();
    expect(container.items.getCount()).toBe(1);

    views.length = 0;
    container.invokeAddConfiguredItems();
    expect(container.items).toBeUndefined();
    container.add(makeChild('new'));
    expect(container.items.items.map((item) => item.id)).toEqual(['new']);
  });

  it('remove and doRemove handle uninitialized items and missing components without throwing', () => {
    const uninitContainer = new TestContainer(null, fakeDetectRef());
    expect(uninitContainer.items).toBeUndefined();
    expect(() => uninitContainer.remove('missing')).not.toThrow();
    expect(uninitContainer.remove('missing')).toBeUndefined();
    expect(() => uninitContainer.doRemove(undefined)).not.toThrow();

    const container = new TestContainer(null, fakeDetectRef());
    container.viewContainer = jasmine.createSpyObj<ViewContainerRef>('ViewContainerRef', ['insert']);
    const child = makeChild('existing');
    const destroySpy = spyOn(child, 'destroy');
    container.add(child);

    // Removing non-existent key does not crash or touch existing children
    expect(() => container.remove('does-not-exist')).not.toThrow();
    expect(container.remove('does-not-exist')).toBeUndefined();
    expect(container.items.getCount()).toBe(1);

    // Removing existing child still removes, destroys, and returns it
    expect(container.remove('existing')).toBe(child);
    expect(container.items.getCount()).toBe(0);
    expect(destroySpy).toHaveBeenCalledTimes(1);
  });

  it('insert mounts hostView into viewContainer and clamps negative/out-of-bounds indices', () => {
    const container = new TestContainer(null, fakeDetectRef());
    const views: ViewRef[] = [];
    const vc = jasmine.createSpyObj<ViewContainerRef>('ViewContainerRef', ['indexOf', 'insert', 'move']);
    Object.defineProperty(vc, 'length', { get: () => views.length });
    vc.indexOf.and.callFake((v: ViewRef) => views.indexOf(v));
    vc.insert.and.callFake((v: ViewRef, idx?: number) => {
      views.splice(idx ?? views.length, 0, v);
      return v;
    });
    vc.move.and.callFake((v: ViewRef, idx: number) => {
      const cur = views.indexOf(v);
      if (cur !== -1) {
        views.splice(cur, 1);
        views.splice(idx, 0, v);
      }
      return v;
    });
    const insertSpy = vc.insert;
    const moveSpy = vc.move;
    container.viewContainer = vc;

    const a = makeChild('a');
    const b = makeChild('b');
    const c = makeChild('c');

    container.insert(99, a);
    container.insert(-5, b);
    container.insert(1, c);

    expect(container.items.items.map((item) => item.id)).toEqual(['b', 'c', 'a']);
    expect(insertSpy).toHaveBeenCalledWith(a.reference.hostView, 0);
    expect(insertSpy).toHaveBeenCalledWith(b.reference.hostView, 0);
    expect(insertSpy).toHaveBeenCalledWith(c.reference.hostView, 1);
    expect(views).toEqual([b.reference.hostView, c.reference.hostView, a.reference.hostView]);

    // Moving an already-inserted child updates both items and viewContainer
    container.insert(2, b);
    expect(container.items.items.map((item) => item.id)).toEqual(['c', 'a', 'b']);
    expect(moveSpy).toHaveBeenCalledWith(b.reference.hostView, 2);
  });
});

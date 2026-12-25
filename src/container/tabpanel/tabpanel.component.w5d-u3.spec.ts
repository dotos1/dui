/**
 * @fileoverview Regression tests for Wave 5D dui-u3 S10-16: TabPanel reload cleanup, dynamic addOne bounds & disabled field alignment.
 * @zh Wave 5D dui-u3 S10-16 回归测试：验证 `TabPanel` 重载配置销毁旧子组件与视图容器、动态 `add()` 自动补齐页签不越界，且 `disabled` 字段与模板一致。
 */

import {
  ChangeDetectorRef,
  ComponentRef,
  ElementRef,
  Injector,
  QueryList,
  Renderer2,
  ViewContainerRef,
  ViewRef,
} from '@angular/core';
import { DuiConfig } from '@dotos1/dui/base';
import { ComponentBase } from '@dotos1/dui/core';
import { TabPanel } from './tabpanel.component';

interface FakeViewContainer {
  vc: ViewContainerRef;
  insertedViews: ViewRef[];
  removedIndices: number[];
  detachedIndices: number[];
  clearCount: number;
}

function createFakeViewContainer(): FakeViewContainer {
  const insertedViews: ViewRef[] = [];
  const removedIndices: number[] = [];
  const detachedIndices: number[] = [];
  const state: FakeViewContainer = {
    vc: {} as ViewContainerRef,
    insertedViews,
    removedIndices,
    detachedIndices,
    clearCount: 0,
  };
  const partial: Partial<ViewContainerRef> = {
    insert(viewRef: ViewRef): ViewRef {
      insertedViews.push(viewRef);
      return viewRef;
    },
    indexOf(viewRef: ViewRef): number {
      return insertedViews.indexOf(viewRef);
    },
    remove(index?: number): void {
      if (typeof index === 'number' && index >= 0 && index < insertedViews.length) {
        removedIndices.push(index);
        insertedViews.splice(index, 1);
      }
    },
    detach(index?: number): ViewRef | null {
      if (typeof index === 'number' && index >= 0 && index < insertedViews.length) {
        detachedIndices.push(index);
        const [detached] = insertedViews.splice(index, 1);
        return detached;
      }
      return null;
    },
    clear(): void {
      state.clearCount++;
      insertedViews.length = 0;
    },
  };
  state.vc = partial as ViewContainerRef;
  return state;
}

function createFakeRenderedChild(id: string, title: string, disabled = false): {
  comp: ComponentBase;
  hostView: ViewRef;
  destroyed: () => boolean;
} {
  let isDestroyed = false;
  const hostView = { destroyed: false } as Partial<ViewRef> as ViewRef;
  const ref = { hostView } as Partial<ComponentRef<ComponentBase>> as ComponentRef<ComponentBase>;

  const comp = Object.create(ComponentBase.prototype) as ComponentBase & { title?: string };
  comp.id = id;
  comp.title = title;
  comp.disabled = disabled;
  comp.reference = ref;
  comp.destroy = () => {
    isDestroyed = true;
  };
  return {
    comp,
    hostView,
    destroyed: () => isDestroyed,
  };
}

function createTabPanelHarness(): {
  panel: TabPanel;
  containers: FakeViewContainer[];
  detectChangesCount: () => number;
} {
  const hostEl = document.createElement('div');
  const containers: FakeViewContainer[] = [];
  let detectCount = 0;

  const renderer = {} as Partial<Renderer2> as Renderer2;
  const injector = {} as Partial<Injector> as Injector;
  const tabQueryList = new QueryList<ViewContainerRef>();

  const syncContainersToTabs = (tabCount: number): void => {
    while (containers.length < tabCount) {
      containers.push(createFakeViewContainer());
    }
    while (containers.length > tabCount) {
      containers.pop();
    }
    tabQueryList.reset(containers.map((c) => c.vc));
  };

  let panelRef: TabPanel | null = null;
  const cdr: Partial<ChangeDetectorRef> = {
    detectChanges(): void {
      detectCount++;
      if (panelRef) {
        const len = Array.isArray(panelRef.tabs) ? panelRef.tabs.length : 0;
        syncContainersToTabs(len);
      }
    },
    markForCheck(): void {},
    detach(): void {},
  };

  const panel = new TabPanel(new ElementRef(hostEl), renderer, injector, cdr as ChangeDetectorRef);
  panelRef = panel;
  panel._tabContainer = tabQueryList;

  return {
    panel,
    containers,
    detectChangesCount: () => detectCount,
  };
}

describe('TabPanel lifecycle, addOne & disabled alignment (W5D dui-u3 S10-16)', () => {
  it('positive: init 浅拷贝 config.items 避免修改外部配置数组，并正确插入子组件视图', () => {
    const { panel, containers } = createTabPanelHarness();
    const child1 = createFakeRenderedChild('c1', 'Tab 1');
    const child2 = createFakeRenderedChild('c2', 'Tab 2', true);
    const externalItems: ComponentBase[] = [child1.comp, child2.comp];

    panel.init({ items: externalItems });

    expect(panel.tabs).not.toBe(externalItems);
    expect(panel.tabs.length).toBe(2);
    expect(panel.items.length).toBe(2);
    expect(containers[0].insertedViews).toEqual([child1.hostView]);
    expect(containers[1].insertedViews).toEqual([child2.hostView]);
  });

  it('negative: 运行时重载 init(newConfig) 销毁全部旧动态子组件并清空旧视图容器，空 config 也不崩溃', () => {
    const { panel, containers } = createTabPanelHarness();
    const old1 = createFakeRenderedChild('old-1', 'Old 1');
    const old2 = createFakeRenderedChild('old-2', 'Old 2');
    panel.init({ items: [old1.comp, old2.comp] });

    const oldVc0 = containers[0];
    const oldVc1 = containers[1];

    const fresh = createFakeRenderedChild('new-1', 'New 1');
    panel.init({ items: [fresh.comp] });

    expect(old1.destroyed()).toBe(true);
    expect(old2.destroyed()).toBe(true);
    expect(oldVc0.clearCount).toBeGreaterThanOrEqual(1);
    expect(oldVc1.clearCount).toBeGreaterThanOrEqual(1);
    expect(panel.items.length).toBe(1);
    expect(panel.tabs.length).toBe(1);
    expect(containers[0].insertedViews).toEqual([fresh.hostView]);

    // 空 config 不崩溃且清理旧项
    expect(() => panel.init(null)).not.toThrow();
    expect(fresh.destroyed()).toBe(true);
    expect(panel.tabs).toEqual([]);
  });

  it('negative: 动态调用 add() 新增页签时不越界崩溃，自动补齐含 disabled 字段的 tab 并触发变更检测', () => {
    const { panel, containers } = createTabPanelHarness();
    const initial = createFakeRenderedChild('t1', 'First');
    const externalItems = [initial.comp];
    panel.init({ items: externalItems });

    const dynamicChild = createFakeRenderedChild('t2', 'Second', true);
    expect(() => panel.add(dynamicChild.comp)).not.toThrow();

    expect(panel.tabs.length).toBe(2);
    expect(panel.tabs[1].title).toBe('Second');
    expect(panel.tabs[1].disabled).toBe(true);
    expect(containers[1].insertedViews).toEqual([dynamicChild.hostView]);
    // 不应污染调用方原始 items 数组
    expect(externalItems.length).toBe(1);
  });

  it('negative: onAdd 写入模板绑定的 disabled 字段并兼容历史 disable 拼写', () => {
    const { panel } = createTabPanelHarness();
    panel.tabs = [];

    panel.onAdd({ title: 'Standard', disabled: true } as DuiConfig);
    panel.onAdd({ titile: 'Legacy', disable: true } as DuiConfig);

    expect(panel.tabs[0]).toEqual({ title: 'Standard', disabled: true });
    expect(panel.tabs[1]).toEqual({ title: 'Legacy', disabled: true });
    expect('disable' in panel.tabs[0]).toBe(false);
  });

  it('positive & negative: remove(comp, false) 仅 detach 不销毁子组件，remove(comp, true) 移除并销毁子组件', () => {
    const { panel, containers } = createTabPanelHarness();
    const keepChild = createFakeRenderedChild('keep-1', 'Keep');
    const dropChild = createFakeRenderedChild('drop-2', 'Drop');
    panel.init({ items: [keepChild.comp, dropChild.comp] });

    // autoDestroy=false 时仅 detach，不调用 vc.remove 且不销毁组件
    panel.remove(keepChild.comp, false);
    expect(containers[0].detachedIndices).toEqual([0]);
    expect(containers[0].removedIndices).toEqual([]);
    expect(keepChild.destroyed()).toBe(false);
    expect(panel.items.length).toBe(1);

    // autoDestroy=true 时调用 vc.remove 并销毁组件
    panel.remove(dropChild.comp, true);
    expect(containers[1].removedIndices).toEqual([0]);
    expect(containers[1].detachedIndices).toEqual([]);
    expect(dropChild.destroyed()).toBe(true);
    expect(panel.items.length).toBe(0);
  });
});

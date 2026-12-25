/**
 * @fileoverview Regression tests for Wave 5B-1 Batch D4 dock-layout P1 fixes (Items 1-8).
 * @zh Wave 5B-1 批次 D4 停靠布局 P1 修复回归测试（条目 1-8）。
 */

import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@dotos1/dui/translator';
import { LayoutConfig, parseSize } from './config/config';
import { ResolvedComponentItemConfig } from './config/resolved-config';
import { ComponentContainer } from './container/component-container';
import { DockLayoutHostComponent } from './dock-layout-host.component';
import { DockLayoutManagerService } from './dock-layout-manager.service';
import { DockLayout } from './dock-layout';
import { ConfigurationError } from './errors/external-error';
import { ComponentItem } from './items/component-item';
import { ContentItem } from './items/content-item';
import { Stack } from './items/stack';
import { DomConstants } from './utils/dom-constants';
import { DragListener } from './utils/drag-listener';
import { ItemType, JsonValue, ResponsiveMode, SizeUnitEnum } from './utils/types';
import { deepExtend, deepExtendValue, extend } from './utils/utils';
import { VirtualLayout } from './virtual-layout';

declare const jest: {
  useFakeTimers(): void;
  useRealTimers(): void;
  advanceTimersByTime(ms: number): void;
  runAllTimers(): void;
};

function createTranslator(): TranslateService {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      {
        provide: TranslateService,
        useValue: {
          instant: (key: string): string => key,
        },
      },
    ],
  });
  return TestBed.inject(TranslateService);
}

function createHostContainer(width = 800, height = 600): HTMLDivElement {
  const el = document.createElement('div');
  el.style.width = `${width}px`;
  el.style.height = `${height}px`;
  Object.defineProperty(el, 'offsetWidth', { value: width, configurable: true });
  Object.defineProperty(el, 'offsetHeight', { value: height, configurable: true });
  Object.defineProperty(el, 'clientWidth', { value: width, configurable: true });
  Object.defineProperty(el, 'clientHeight', { value: height, configurable: true });
  document.body.appendChild(el);
  return el;
}

function dispatchPointer(
  target: EventTarget,
  type: string,
  init: { pageX?: number; pageY?: number; isPrimary?: boolean } = {},
): Event {
  const ev = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(ev, 'pageX', { value: init.pageX ?? 0, configurable: true });
  Object.defineProperty(ev, 'pageY', { value: init.pageY ?? 0, configurable: true });
  Object.defineProperty(ev, 'isPrimary', { value: init.isPrimary ?? true, configurable: true });
  target.dispatchEvent(ev);
  return ev;
}

describe('Wave 5B-1 Batch D4 dock-layout P1 regressions', () => {
  const containersToCleanup: HTMLElement[] = [];
  const layoutsToCleanup: VirtualLayout[] = [];

  afterEach(() => {
    while (layoutsToCleanup.length > 0) {
      const layout = layoutsToCleanup.pop();
      if (layout) {
        try {
          layout.destroy();
        } catch {
          // Layout may already be destroyed by the test case.
        }
      }
    }
    while (containersToCleanup.length > 0) {
      const el = containersToCleanup.pop();
      el?.remove();
    }
    document.body.classList.remove(DomConstants.ClassName.Dragging);
    jest.useRealTimers();
  });

  // ---------------------------------------------------------------------------
  // Item 1: T3_ts_dui-S08-10 (DockLayoutManagerService memory leak & splice bug)
  // ---------------------------------------------------------------------------
  describe('Item 1: DockLayoutManagerService lifecycle and removal (T3_ts_dui-S08-10)', () => {
    function createStubHost(dockLayout: DockLayout): DockLayoutHostComponent {
      return Object.assign(Object.create(DockLayoutHostComponent.prototype) as DockLayoutHostComponent, {
        _dockLayout: dockLayout,
        getComponentRef: () => undefined,
      });
    }

    function createDockLayoutWithRegisteredPanel(translator: TranslateService): DockLayout {
      const hostEl = createHostContainer();
      containersToCleanup.push(hostEl);
      const layout = new DockLayout(translator, hostEl);
      layoutsToCleanup.push(layout);
      layout.bindComponentEvent = (container: ComponentContainer) => ({
        virtual: false,
        component: { container },
      });
      layout.unbindComponentEvent = () => undefined;
      layout.loadLayout({
        root: {
          type: ItemType.stack,
          id: 'main-stack',
          content: [],
        },
      });
      return layout;
    }

    it('negative/leak: removes component on UI itemDestroyed and resets on host switch', () => {
      const translator = createTranslator();
      const service = new DockLayoutManagerService(translator);

      const layout1 = createDockLayoutWithRegisteredPanel(translator);
      const host1 = createStubHost(layout1);
      service.setDockLayoutHostComponent(host1);

      const compSpec1 = {
        id: 'panel-1',
        title: { label: 'Panel 1' },
        content: { id: 'main-stack' },
      };
      const compSpec2 = {
        id: 'panel-2',
        title: { label: 'Panel 2' },
        content: { id: 'main-stack' },
      };
      service.addComponent(compSpec1, 'main-stack');
      service.addComponent(compSpec2, 'main-stack');
      expect(service.components.length).toBe(2);
      expect(service.getComponent('panel-1')).toBeDefined();

      // Simulate user closing panel-1 directly in the UI (outside DockLayoutManagerService)
      const item1 = layout1.findFirstComponentItemById('panel-1');
      expect(item1).toBeDefined();
      item1?.close();

      expect(service.getComponent('panel-1')).toBeUndefined();
      expect(service.components.length).toBe(1);
      expect(service.getComponent('panel-2')).toBeDefined();

      // Switch to a new host: previous _components must be cleared and old listener detached
      const layout2 = createDockLayoutWithRegisteredPanel(translator);
      const host2 = createStubHost(layout2);
      service.setDockLayoutHostComponent(host2);

      expect(service.components.length).toBe(0);
      expect(service.getComponent('panel-2')).toBeUndefined();

      // Closing remaining item on old layout1 must not affect service bound to host2
      const item2 = layout1.findFirstComponentItemById('panel-2');
      expect(() => item2?.close()).not.toThrow();
      expect(service.components.length).toBe(0);

      service.ngOnDestroy();
    });

    it('negative/bug: removeComponents removes all consecutive duplicate-id items without skipping', () => {
      const translator = createTranslator();
      const service = new DockLayoutManagerService(translator);

      service.components.push({ id: 'dup' }, { id: 'dup' }, { id: 'keep' }, { id: 'dup' });
      service.removeComponents({ id: 'dup' });

      expect(service.components).toEqual([{ id: 'keep' }]);
      service.ngOnDestroy();
    });

    it('positive: keeps unrelated panels intact including panels with empty default id', () => {
      const translator = createTranslator();
      const service = new DockLayoutManagerService(translator);
      const layout = createDockLayoutWithRegisteredPanel(translator);
      service.setDockLayoutHostComponent(createStubHost(layout));

      service.addComponent({ title: { label: 'Anon A' }, content: { id: 'main-stack' } });
      service.addComponent({ title: { label: 'Anon B' }, content: { id: 'main-stack' } });
      expect(service.components.length).toBe(2);

      const firstItem = service.components[0] as ComponentItem;
      const secondItem = service.components[1] as ComponentItem;
      firstItem.close();

      expect(service.components.length).toBe(1);
      expect(service.components[0]).toBe(secondItem);
      service.ngOnDestroy();
    });
  });

  // ---------------------------------------------------------------------------
  // Item 2: T3_ts_dui-S08-02 (DockLayout._registeredComponentMap memory leak)
  // ---------------------------------------------------------------------------
  describe('Item 2: DockLayout unbindComponent and destroy map cleanup (T3_ts_dui-S08-02)', () => {
    class SimpleWidget {
      constructor(public container: ComponentContainer, public state: JsonValue | undefined) {
        container.element.textContent = 'simple';
      }
    }

    class VirtualWidget implements DockLayout.VirtuableComponent {
      rootHtmlElement: HTMLElement;
      constructor(public container: ComponentContainer) {
        this.rootHtmlElement = document.createElement('div');
        this.rootHtmlElement.className = 'virtual-widget-root';
      }
    }

    it('negative/leak: deletes entries from _registeredComponentMap on unbind and clears maps on destroy', () => {
      const translator = createTranslator();
      const hostEl = createHostContainer();
      containersToCleanup.push(hostEl);
      const layout = new DockLayout(translator, hostEl);
      layoutsToCleanup.push(layout);

      layout.registerComponentConstructor(translator, 'simple', SimpleWidget, false);
      layout.registerComponentConstructor(translator, 'virt', VirtualWidget, true);
      layout.loadLayout({
        root: {
          type: ItemType.row,
          content: [
            { type: ItemType.component, id: 'c1', componentType: 'simple', componentState: { a: 1 } },
            { type: ItemType.component, id: 'c2', componentType: 'virt' },
          ],
        },
      });

      const registeredMap = Reflect.get(layout, '_registeredComponentMap') as Map<ComponentContainer, unknown>;
      const virtuableMap = Reflect.get(layout, '_virtuableComponentMap') as Map<ComponentContainer, unknown>;
      expect(registeredMap.size).toBe(2);
      expect(virtuableMap.size).toBe(1);

      const item1 = layout.findFirstComponentItemById('c1');
      expect(item1).toBeDefined();
      item1?.close();

      // c1 must be removed from _registeredComponentMap immediately on close
      expect(registeredMap.size).toBe(1);
      expect(virtuableMap.size).toBe(1);

      // destroy() must clear both maps and remove virtual DOM element
      layout.destroy();
      expect(registeredMap.size).toBe(0);
      expect(virtuableMap.size).toBe(0);
      expect(hostEl.querySelector('.virtual-widget-root')).toBeNull();
    });

    it('positive: non-registered components still delegate to VirtualLayout unbindComponentEvent', () => {
      const translator = createTranslator();
      const hostEl = createHostContainer();
      containersToCleanup.push(hostEl);
      const unbound: ComponentContainer[] = [];
      const layout = new DockLayout(
        translator,
        hostEl,
        (container) => ({ virtual: false, component: { ok: true, container } }),
        (container) => {
          unbound.push(container);
        },
      );
      layoutsToCleanup.push(layout);

      layout.loadLayout({
        root: {
          type: ItemType.component,
          id: 'custom-1',
          componentType: 'unregistered-type',
        },
      });

      const item = layout.findFirstComponentItemById('custom-1');
      expect(item).toBeDefined();
      const container = item?.container;
      layout.destroy();

      expect(unbound).toEqual([container]);
    });
  });

  // ---------------------------------------------------------------------------
  // Item 3: T3_ts_dui-S08-08 (LayoutManager.addChildContentItemsToContainer)
  // ---------------------------------------------------------------------------
  describe('Item 3: LayoutManager responsive collapse preserves all panels (T3_ts_dui-S08-08)', () => {
    function createResponsiveLayout(translator: TranslateService, width: number): DockLayout {
      const hostEl = createHostContainer(width, 600);
      containersToCleanup.push(hostEl);
      const layout = new DockLayout(
        translator,
        hostEl,
        (container) => ({ virtual: false, component: { id: container.title } }),
        () => undefined,
      );
      layoutsToCleanup.push(layout);
      return layout;
    }

    it('negative/bug: moves all items from multi-item stack and nested column stacks without skipping half', () => {
      const translator = createTranslator();
      const layout = createResponsiveLayout(translator, 600);
      layout.loadLayout({
        settings: {
          responsiveMode: ResponsiveMode.always,
        },
        dimensions: {
          defaultMinItemWidth: '250px',
        },
        root: {
          type: ItemType.row,
          content: [
            {
              type: ItemType.stack,
              id: 'left-stack',
              content: [
                { type: ItemType.component, id: 'L1', componentType: 'panel', title: 'L1' },
              ],
            },
            {
              type: ItemType.column,
              id: 'right-col',
              content: [
                {
                  type: ItemType.stack,
                  id: 'right-stack-1',
                  content: [
                    { type: ItemType.component, id: 'R1', componentType: 'panel', title: 'R1' },
                    { type: ItemType.component, id: 'R2', componentType: 'panel', title: 'R2' },
                    { type: ItemType.component, id: 'R3', componentType: 'panel', title: 'R3' },
                    { type: ItemType.component, id: 'R4', componentType: 'panel', title: 'R4' },
                  ],
                },
                {
                  type: ItemType.stack,
                  id: 'right-stack-2',
                  content: [
                    { type: ItemType.component, id: 'R5', componentType: 'panel', title: 'R5' },
                    { type: ItemType.component, id: 'R6', componentType: 'panel', title: 'R6' },
                  ],
                },
              ],
            },
          ],
        },
      });

      // Shrink below 2 * 250px = 500px to trigger responsive column collapse
      layout.setSize(400, 600);

      const stacks = layout.getAllStacks();
      expect(stacks.length).toBe(1);
      const remainingIds = stacks[0].contentItems.map((ci: ContentItem) => ci.id);
      expect(remainingIds).toEqual(['L1', 'R1', 'R2', 'R3', 'R4', 'R5', 'R6']);
    });

    it('positive: keeps columns intact when container width fits all columns', () => {
      const translator = createTranslator();
      const layout = createResponsiveLayout(translator, 800);
      layout.loadLayout({
        settings: {
          responsiveMode: ResponsiveMode.always,
        },
        dimensions: {
          defaultMinItemWidth: '200px',
        },
        root: {
          type: ItemType.row,
          content: [
            { type: ItemType.component, id: 'A', componentType: 'panel', title: 'A' },
            { type: ItemType.component, id: 'B', componentType: 'panel', title: 'B' },
          ],
        },
      });

      layout.setSize(600, 600);
      const stacks = layout.getAllStacks();
      expect(stacks.length).toBe(2);
      expect(stacks[0].contentItems[0].id).toBe('A');
      expect(stacks[1].contentItems[0].id).toBe('B');
    });
  });

  // ---------------------------------------------------------------------------
  // Item 4: T3_ts_dui-S08-03 (VirtualLayout.destroy unbind ordering)
  // ---------------------------------------------------------------------------
  describe('Item 4: VirtualLayout.destroy invokes unbindComponentEvent before clearing (T3_ts_dui-S08-03)', () => {
    it('negative/leak: notifies unbindComponentEvent for every bound container on destroy', () => {
      const translator = createTranslator();
      const hostEl = createHostContainer();
      containersToCleanup.push(hostEl);
      const boundContainers: ComponentContainer[] = [];
      const unboundContainers: ComponentContainer[] = [];

      const layout = new VirtualLayout(
        translator,
        hostEl,
        (container) => {
          boundContainers.push(container);
          return { virtual: true, component: { id: container.title } };
        },
        (container) => {
          unboundContainers.push(container);
        },
      );
      layoutsToCleanup.push(layout);

      layout.loadLayout({
        root: {
          type: ItemType.row,
          content: [
            { type: ItemType.component, id: 'v1', componentType: 'p1', title: 'P1' },
            { type: ItemType.component, id: 'v2', componentType: 'p2', title: 'P2' },
          ],
        },
      });

      expect(boundContainers.length).toBe(2);
      expect(unboundContainers.length).toBe(0);

      layout.destroy();

      expect(unboundContainers.length).toBe(2);
      expect(unboundContainers).toEqual(jasmine.arrayContaining(boundContainers));
      expect(layout.bindComponentEvent).toBeUndefined();
      expect(layout.unbindComponentEvent).toBeUndefined();
    });

    it('positive: invokes releaseComponentEvent fallback on destroy when unbindComponentEvent is unset', () => {
      const translator = createTranslator();
      const hostEl = createHostContainer();
      containersToCleanup.push(hostEl);
      const released: unknown[] = [];

      const layout = new VirtualLayout(translator, hostEl);
      layoutsToCleanup.push(layout);
      layout.getComponentEvent = () => ({ tag: 'legacy-widget' });
      layout.releaseComponentEvent = (_container, comp) => {
        released.push(comp);
      };

      layout.loadLayout({
        root: {
          type: ItemType.component,
          id: 'legacy-1',
          componentType: 'legacy',
        },
      });

      layout.destroy();
      expect(released).toEqual([{ tag: 'legacy-widget' }]);
      expect(layout.getComponentEvent).toBeUndefined();
      expect(layout.releaseComponentEvent).toBeUndefined();
    });
  });

  // ---------------------------------------------------------------------------
  // Item 5: T3_ts_dui-S08-01 (parseSize & defaultMinItemHeight/Width)
  // ---------------------------------------------------------------------------
  describe('Item 5: parseSize and Dimensions defaultMinItemWidth/Height (T3_ts_dui-S08-01)', () => {
    it('negative/crash: resolves pixel-suffixed dimensions and survives fromResolved round-trip', () => {
      const translator = createTranslator();
      const initial: LayoutConfig = {
        dimensions: {
          defaultMinItemHeight: '0px',
          defaultMinItemWidth: '24px',
        },
        root: {
          type: ItemType.component,
          componentType: 'demo',
        },
      };

      const resolved1 = LayoutConfig.resolve(translator, initial);
      expect(resolved1.dimensions.defaultMinItemHeight).toBe(0);
      expect(resolved1.dimensions.defaultMinItemHeightUnit).toBe(SizeUnitEnum.Pixel);
      expect(resolved1.dimensions.defaultMinItemWidth).toBe(24);
      expect(resolved1.dimensions.defaultMinItemWidthUnit).toBe(SizeUnitEnum.Pixel);

      // Previously crashed deterministically here because fromResolved emits '0px' / '24px'
      const serialized = LayoutConfig.fromResolved(resolved1);
      expect(serialized.dimensions?.defaultMinItemHeight).toBe('0px');
      expect(serialized.dimensions?.defaultMinItemWidth).toBe('24px');

      const resolved2 = LayoutConfig.resolve(translator, serialized);
      expect(resolved2.dimensions.defaultMinItemHeight).toBe(0);
      expect(resolved2.dimensions.defaultMinItemWidth).toBe(24);
    });

    it('negative/validation: rejects invalid number, unknown unit, and unsupported unit strings', () => {
      const translator = createTranslator();
      expect(() =>
        LayoutConfig.Dimensions.resolveDefaultMinItemWidth(translator, {
          defaultMinItemWidth: 'not-a-number',
        }),
      ).toThrow(ConfigurationError);
      expect(() =>
        LayoutConfig.Dimensions.resolveDefaultMinItemWidth(translator, {
          defaultMinItemWidth: '20%',
        }),
      ).toThrow(ConfigurationError);
      expect(() =>
        LayoutConfig.Dimensions.resolveDefaultMinItemHeight(translator, {
          defaultMinItemHeight: '20em',
        }),
      ).toThrow(ConfigurationError);
      expect(() =>
        LayoutConfig.Dimensions.resolveDefaultMinItemHeight(translator, {
          defaultMinItemHeight: '20',
        }),
      ).toThrow(ConfigurationError);
      expect(() =>
        parseSize(translator, NaN, [SizeUnitEnum.Pixel], SizeUnitEnum.Pixel),
      ).toThrow(ConfigurationError);
    });

    it('positive: supports unit strings, defaults, and explicit numeric+sizeUnit fallback', () => {
      const translator = createTranslator();
      expect(LayoutConfig.Dimensions.resolveDefaultMinItemHeight(translator, undefined)).toEqual({
        size: 0,
        sizeUnit: SizeUnitEnum.Pixel,
      });
      expect(
        parseSize(translator, '50%', [SizeUnitEnum.Percent, SizeUnitEnum.Fractional], SizeUnitEnum.Percent),
      ).toEqual({
        size: 50,
        sizeUnit: SizeUnitEnum.Percent,
      });
      expect(
        parseSize(translator, 30, [SizeUnitEnum.Percent, SizeUnitEnum.Fractional], SizeUnitEnum.Percent),
      ).toEqual({
        size: 30,
        sizeUnit: SizeUnitEnum.Percent,
      });
    });
  });

  // ---------------------------------------------------------------------------
  // Item 6: T3_ts_dui-S09-02 (ComponentItem.toConfig componentType handling)
  // ---------------------------------------------------------------------------
  describe('Item 6: ComponentItem.toConfig preserves string/null/object componentType (T3_ts_dui-S09-02)', () => {
    function loadSingleComponentAndSerialize(
      translator: TranslateService,
      componentType: JsonValue,
    ): ResolvedComponentItemConfig {
      const hostEl = createHostContainer();
      containersToCleanup.push(hostEl);
      const layout = new DockLayout(
        translator,
        hostEl,
        () => ({ virtual: false, component: {} }),
        () => undefined,
      );
      layoutsToCleanup.push(layout);
      layout.loadLayout({
        root: {
          type: ItemType.component,
          id: 'item-1',
          componentType,
        },
      });
      const compItem = layout.findFirstComponentItemById('item-1');
      expect(compItem).toBeDefined();
      return (compItem as ComponentItem).toConfig();
    }

    it('negative/bug: preserves string componentType, handles null without TypeError, copies plain JSON object', () => {
      const translator = createTranslator();

      const strConfig = loadSingleComponentAndSerialize(translator, 'chart-panel');
      expect(strConfig.componentType).toBe('chart-panel');

      const nullConfig = loadSingleComponentAndSerialize(translator, null);
      expect(nullConfig.componentType).toBeNull();

      const objConfig = loadSingleComponentAndSerialize(translator, { kind: 'viewer', version: 2 });
      expect(objConfig.componentType).toEqual({ kind: 'viewer', version: 2 });
    });

    it('positive: keeps xtype and DOM node.tagName extraction for DUI widget objects', () => {
      const translator = createTranslator();

      const xtypeConfig = loadSingleComponentAndSerialize(translator, { xtype: 'jupyter-notebook' });
      expect(xtypeConfig.componentType).toBe('jupyter-notebook');

      const nodeHost = { node: { tagName: 'SECTION' } };
      const nodeConfig = loadSingleComponentAndSerialize(translator, nodeHost);
      expect(nodeConfig.componentType).toBe('section');
    });

    it('对象里带着运行中的部件（循环引用）时，保存布局不会无限递归', () => {
      const translator = createTranslator();
      const hostEl = createHostContainer();
      containersToCleanup.push(hostEl);
      const layout = new DockLayout(translator, hostEl, () => ({ virtual: false, component: {} }), () => undefined);
      layoutsToCleanup.push(layout);
      layout.loadLayout({ root: { type: ItemType.component, id: 'item-1', componentType: 'x' } });
      const item = layout.findFirstComponentItemById('item-1') as ComponentItem;
      const live: Record<string, unknown> = { rendered: true };
      live['reference'] = { owner: live };
      Object.defineProperty(item, 'componentType', { value: live });
      expect(item.toConfig().componentType).toBe('');
    });

    it('已保存的布局（数字尺寸加单位）能读回，再保存后内容一致', () => {
      const translator = createTranslator();
      const open = (root: unknown) => {
        const hostEl = createHostContainer();
        containersToCleanup.push(hostEl);
        const layout = new DockLayout(translator, hostEl, () => ({ virtual: false, component: {} }), () => undefined);
        layoutsToCleanup.push(layout);
        layout.loadLayout({ root } as LayoutConfig);
        return JSON.parse(JSON.stringify(layout.saveLayout().root)) as unknown;
      };
      const first = open({
        type: ItemType.row,
        content: [
          { type: ItemType.stack, id: 's1', size: '30%', content: [{ type: ItemType.component, id: 'a', componentType: 'p' }] },
          { type: ItemType.stack, id: 's2', size: '70%', content: [{ type: ItemType.component, id: 'b', componentType: 'q' }] },
        ],
      });
      expect(JSON.stringify(first)).toContain('"size":30,"sizeUnit":"%"');
      expect(open(first)).toEqual(first);
    });
  });

  // ---------------------------------------------------------------------------
  // Item 7: T3_ts_dui-S09-03 (DragListener destroy timer/state & pointercancel)
  // ---------------------------------------------------------------------------
  describe('Item 7: DragListener cleanup on destroy and pointercancel (T3_ts_dui-S09-03)', () => {
    it('negative/leak: destroy within 1800ms cancels pending timeout and prevents body dragging leak', () => {
      jest.useFakeTimers();
      const el = document.createElement('div');
      const iframe = document.createElement('iframe');
      document.body.appendChild(el);
      document.body.appendChild(iframe);
      containersToCleanup.push(el, iframe);

      const listener = new DragListener(el, []);
      const onDragStart = jasmine.createSpy('onDragStart');
      listener.on('dragStart', onDragStart);

      dispatchPointer(el, 'pointerdown', { pageX: 10, pageY: 10 });
      listener.destroy();

      jest.advanceTimersByTime(2500);
      expect(onDragStart).not.toHaveBeenCalled();
      expect(document.body.classList.contains(DomConstants.ClassName.Dragging)).toBe(false);
      expect(iframe.style.pointerEvents).toBe('');
    });

    it('negative/leak: destroy mid-drag cleans body/element classes and iframe pointer-events without emitting dragStop', () => {
      const el = document.createElement('div');
      const iframe = document.createElement('iframe');
      document.body.appendChild(el);
      document.body.appendChild(iframe);
      containersToCleanup.push(el, iframe);

      const listener = new DragListener(el, []);
      const onDragStop = jasmine.createSpy('onDragStop');
      listener.on('dragStop', onDragStop);

      dispatchPointer(el, 'pointerdown', { pageX: 0, pageY: 0 });
      dispatchPointer(document, 'pointermove', { pageX: 30, pageY: 0 });
      expect(document.body.classList.contains(DomConstants.ClassName.Dragging)).toBe(true);
      expect(el.classList.contains(DomConstants.ClassName.Dragging)).toBe(true);
      expect(iframe.style.pointerEvents).toBe('none');

      listener.destroy();

      expect(document.body.classList.contains(DomConstants.ClassName.Dragging)).toBe(false);
      expect(el.classList.contains(DomConstants.ClassName.Dragging)).toBe(false);
      expect(iframe.style.pointerEvents).toBe('');
      expect(onDragStop).not.toHaveBeenCalled();
    });

    it('negative/leak: pointercancel stops tracking, restores DOM state, and emits dragStop', () => {
      jest.useFakeTimers();
      const el = document.createElement('div');
      const iframe = document.createElement('iframe');
      document.body.appendChild(el);
      document.body.appendChild(iframe);
      containersToCleanup.push(el, iframe);

      const listener = new DragListener(el, []);
      const onDrag = jasmine.createSpy('onDrag');
      const onDragStop = jasmine.createSpy('onDragStop');
      listener.on('drag', onDrag);
      listener.on('dragStop', onDragStop);

      dispatchPointer(el, 'pointerdown', { pageX: 0, pageY: 0 });
      dispatchPointer(document, 'pointermove', { pageX: 25, pageY: 0 });
      expect(onDrag).toHaveBeenCalledTimes(1);

      dispatchPointer(document, 'pointercancel', { pageX: 25, pageY: 0 });
      expect(onDragStop).toHaveBeenCalledTimes(1);
      expect(document.body.classList.contains(DomConstants.ClassName.Dragging)).toBe(false);
      expect(iframe.style.pointerEvents).toBe('');

      // Subsequent pointermove must not emit drag because document listeners were removed
      dispatchPointer(document, 'pointermove', { pageX: 60, pageY: 0 });
      expect(onDrag).toHaveBeenCalledTimes(1);
      listener.destroy();
    });

    it('negative/leak: repeated pointerdown clears prior timeout so dragStart fires only once', () => {
      jest.useFakeTimers();
      const el = document.createElement('div');
      document.body.appendChild(el);
      containersToCleanup.push(el);

      const listener = new DragListener(el, []);
      const onDragStart = jasmine.createSpy('onDragStart');
      listener.on('dragStart', onDragStart);

      dispatchPointer(el, 'pointerdown', { pageX: 1, pageY: 1 });
      jest.advanceTimersByTime(1000);
      dispatchPointer(el, 'pointerdown', { pageX: 2, pageY: 2 });
      jest.advanceTimersByTime(1000);
      expect(onDragStart).not.toHaveBeenCalled();

      jest.advanceTimersByTime(1000);
      expect(onDragStart).toHaveBeenCalledTimes(1);
      expect(onDragStart).toHaveBeenCalledWith(2, 2);
      listener.destroy();
    });

    it('positive: normal pointerdown -> move -> pointerup lifecycle emits dragStart, drag, dragStop', () => {
      const el = document.createElement('div');
      document.body.appendChild(el);
      containersToCleanup.push(el);

      const listener = new DragListener(el, []);
      const onDragStart = jasmine.createSpy('onDragStart');
      const onDrag = jasmine.createSpy('onDrag');
      const onDragStop = jasmine.createSpy('onDragStop');
      listener.on('dragStart', onDragStart);
      listener.on('drag', onDrag);
      listener.on('dragStop', onDragStop);

      dispatchPointer(el, 'pointerdown', { pageX: 5, pageY: 5 });
      dispatchPointer(document, 'pointermove', { pageX: 25, pageY: 10 });
      dispatchPointer(document, 'pointerup', { pageX: 25, pageY: 10 });

      expect(onDragStart).toHaveBeenCalledWith(5, 5);
      expect(onDrag).toHaveBeenCalledTimes(1);
      expect(onDragStop).toHaveBeenCalledTimes(1);
      expect(document.body.classList.contains(DomConstants.ClassName.Dragging)).toBe(false);
      listener.destroy();
    });
  });

  // ---------------------------------------------------------------------------
  // Item 8: T3_ts_dui-S09-01 (deepExtend / extend prototype pollution)
  // ---------------------------------------------------------------------------
  describe('Item 8: deepExtend and extend block prototype pollution (T3_ts_dui-S09-01)', () => {
    it('negative/security: blocks __proto__, constructor.prototype, and nested pollution payloads', () => {
      const protoPayload = JSON.parse('{"__proto__":{"pollutedD4Proto":true},"safe":1}') as Record<string, unknown>;
      const ctorPayload = JSON.parse(
        '{"constructor":{"prototype":{"pollutedD4Ctor":true}},"ok":2}',
      ) as Record<string, unknown>;
      const nestedPayload = JSON.parse(
        '{"nested":{"__proto__":{"pollutedD4Nested":true},"prototype":{"pollutedD4P":true},"keep":"yes"}}',
      ) as Record<string, unknown>;

      const res1 = deepExtend({}, protoPayload);
      const res2 = deepExtend({}, ctorPayload);
      const res3 = deepExtend({ nested: {} }, nestedPayload);
      const res4 = extend({}, protoPayload);
      const res5 = deepExtendValue({}, protoPayload) as Record<string, unknown>;

      expect(Reflect.get(Object.prototype, 'pollutedD4Proto')).toBeUndefined();
      expect(Reflect.get(Object.prototype, 'pollutedD4Ctor')).toBeUndefined();
      expect(Reflect.get(Object.prototype, 'pollutedD4Nested')).toBeUndefined();
      expect(Reflect.get(Object.prototype, 'pollutedD4P')).toBeUndefined();
      expect(res1['safe']).toBe(1);
      expect(res2['ok']).toBe(2);
      expect((res3['nested'] as Record<string, unknown>)['keep']).toBe('yes');
      expect(res4['safe']).toBe(1);
      expect(res5['safe']).toBe(1);
    });

    it('positive: deeply merges normal nested objects, arrays, and null-prototype sources', () => {
      const nullProtoSrc = Object.create(null) as Record<string, unknown>;
      nullProtoSrc['a'] = { x: 1, y: 2 };
      nullProtoSrc['arr'] = [1, { k: 'v' }];

      const target: Record<string, unknown> = { a: { z: 3 }, keep: true };
      const merged = deepExtend(target, nullProtoSrc);

      expect(merged).toEqual({
        a: { z: 3, x: 1, y: 2 },
        arr: [1, { k: 'v' }],
        keep: true,
      });
      // Array elements must be cloned rather than aliased
      expect((merged['arr'] as unknown[])[1]).not.toBe((nullProtoSrc['arr'] as unknown[])[1]);
    });
  });
});

/**
 * @fileoverview Regression tests for Wave 5B-1 Batch D4 GridsterDraggable & GridsterResizable lifecycle fixes (Items 9-10).
 * @zh Wave 5B-1 批次 D4 GridsterDraggable 与 GridsterResizable 生命周期清理回归测试（条目 9-10）。
 */

import { ChangeDetectorRef, NgZone, Renderer2 } from '@angular/core';
import { GridsterComponentInterface } from './gridster.interface';
import { GridsterCompact } from './gridsterCompact.service';
import { DirTypes, GridsterConfig } from './gridsterConfig.interface';
import { GridsterConfigS } from './gridsterConfigS.interface';
import { GridsterDraggable } from './gridsterDraggable.service';
import { GridsterEmptyCell } from './gridsterEmptyCell.service';
import { GridsterItem } from './gridsterItem.interface';
import { GridsterItemComponentInterface } from './gridsterItemComponent.interface';
import { GridsterRenderer } from './gridsterRenderer.service';
import { GridsterResizable } from './gridsterResizable.service';

declare const jest: {
  useFakeTimers(): void;
  useRealTimers(): void;
  advanceTimersByTime(ms: number): void;
  runAllTimers(): void;
  getTimerCount(): number;
};

interface ListenerRecord {
  target: unknown;
  eventName: string;
  callback: (event: unknown) => boolean | void;
  removed: boolean;
}

class TrackingRenderer extends Renderer2 {
  readonly data: Record<string, unknown> = {};
  readonly listeners: ListenerRecord[] = [];
  readonly addedClasses: string[] = [];
  readonly removedClasses: string[] = [];

  get activeListeners(): ListenerRecord[] {
    return this.listeners.filter((l) => !l.removed);
  }

  destroy(): void {}
  createElement(): unknown {
    return document.createElement('div');
  }
  createComment(): unknown {
    return document.createComment('');
  }
  createText(value: string): unknown {
    return document.createTextNode(value);
  }
  appendChild(): void {}
  insertBefore(): void {}
  removeChild(): void {}
  selectRootElement(): unknown {
    return document.body;
  }
  parentNode(): unknown {
    return null;
  }
  nextSibling(): unknown {
    return null;
  }
  setAttribute(): void {}
  removeAttribute(): void {}
  addClass(_el: unknown, name: string): void {
    this.addedClasses.push(name);
  }
  removeClass(_el: unknown, name: string): void {
    this.removedClasses.push(name);
  }
  setStyle(): void {}
  removeStyle(): void {}
  setProperty(): void {}
  setValue(): void {}
  listen(
    target: unknown,
    eventName: string,
    callback: (event: unknown) => boolean | void,
  ): () => void {
    const rec: ListenerRecord = { target, eventName, callback, removed: false };
    this.listeners.push(rec);
    return () => {
      rec.removed = true;
    };
  }
}

interface Harness {
  renderer: TrackingRenderer;
  zone: NgZone;
  gridEl: HTMLDivElement;
  gridster: GridsterComponentInterface;
  itemComp: GridsterItemComponentInterface;
  updateGridSpy: jasmine.Spy;
  previewStyleSpy: jasmine.Spy;
  setSizeSpy: jasmine.Spy;
  checkItemChangesSpy: jasmine.Spy;
}

function createGridsterHarness(optionsOverride: GridsterConfig = {}): Harness {
  const renderer = new TrackingRenderer();
  const zone = new NgZone({ enableLongStackTrace: false });
  const gridEl = document.createElement('div');
  Object.defineProperty(gridEl, 'offsetWidth', { value: 600, configurable: true });
  Object.defineProperty(gridEl, 'offsetHeight', { value: 600, configurable: true });
  Object.defineProperty(gridEl, 'offsetLeft', { value: 0, configurable: true });
  Object.defineProperty(gridEl, 'offsetTop', { value: 0, configurable: true });
  Object.defineProperty(gridEl, 'scrollLeft', { value: 0, writable: true, configurable: true });
  Object.defineProperty(gridEl, 'scrollTop', { value: 0, writable: true, configurable: true });
  Object.defineProperty(gridEl, 'scrollWidth', { value: 600, configurable: true });

  const itemEl = document.createElement('div');
  const updateGridSpy = jasmine.createSpy('updateGrid');
  const previewStyleSpy = jasmine.createSpy('previewStyle');
  const setSizeSpy = jasmine.createSpy('setSize');
  const checkItemChangesSpy = jasmine.createSpy('checkItemChanges');

  const $options: GridsterConfigS = {
    gridType: 'fit',
    fixedColWidth: 100,
    fixedRowHeight: 100,
    keepFixedHeightInMobile: false,
    keepFixedWidthInMobile: false,
    setGridSize: false,
    compactType: 'none',
    mobileBreakpoint: 640,
    minCols: 1,
    maxCols: 10,
    minRows: 1,
    maxRows: 10,
    defaultItemCols: 1,
    defaultItemRows: 1,
    maxItemCols: 10,
    maxItemRows: 10,
    minItemCols: 1,
    minItemRows: 1,
    minItemArea: 1,
    maxItemArea: 100,
    margin: 10,
    outerMargin: true,
    outerMarginTop: null,
    outerMarginRight: null,
    outerMarginBottom: null,
    outerMarginLeft: null,
    useTransformPositioning: false,
    scrollSensitivity: 50,
    scrollSpeed: 20,
    draggable: {
      enabled: true,
      delayStart: optionsOverride.draggable?.delayStart ?? 0,
      ignoreContentClass: 'gridster-item-content',
      ignoreContent: false,
      dragHandleClass: 'drag-handler',
      dropOverItems: false,
      dropOverItemsCallback: () => undefined,
    },
    resizable: {
      enabled: true,
      delayStart: optionsOverride.resizable?.delayStart ?? 0,
      handles: { s: true, e: true, n: true, w: true, se: true, ne: true, sw: true, nw: true },
    },
    swap: false,
    swapWhileDragging: false,
    pushItems: false,
    disablePushOnDrag: true,
    disablePushOnResize: true,
    pushDirections: { north: false, east: false, south: false, west: false },
    pushResizeItems: false,
    displayGrid: 'onDrag&Resize',
    disableWindowResize: false,
    disableWarnings: true,
    scrollToNewItems: false,
    disableScrollHorizontal: optionsOverride.disableScrollHorizontal ?? true,
    disableScrollVertical: optionsOverride.disableScrollVertical ?? true,
    disableAutoPositionOnConflict: false,
    dirType: DirTypes.LTR,
    enableEmptyCellClick: false,
    enableEmptyCellContextMenu: false,
    enableEmptyCellDrop: false,
    enableEmptyCellDrag: false,
    enableOccupiedCellDrop: false,
    emptyCellDragMaxCols: 10,
    emptyCellDragMaxRows: 10,
    ignoreMarginInRow: false,
    api: {
      resize: () => undefined,
      optionsChanged: () => undefined,
      getNextPossiblePosition: () => false,
      getFirstPossiblePosition: (item: GridsterItem) => item,
      getLastPossiblePosition: (item: GridsterItem) => item,
    },
    baseLayerIndex: 1,
    maxLayerIndex: 2,
    defaultLayerIndex: 1,
    allowMultiLayer: false,
  };

  const gridRenderer = Object.assign(
    Object.create(GridsterRenderer.prototype) as GridsterRenderer,
    {
      setCellPosition: jasmine.createSpy('setCellPosition'),
      updateItem: jasmine.createSpy('updateItem'),
    },
  );

  const gridster: GridsterComponentInterface = {
    $options,
    grid: [],
    checkCollision: () => false,
    checkCollisionForSwaping: () => false,
    positionXToPixels: (x: number) => x * 100,
    pixelsToPositionX: (x: number, fn: (n: number) => number) => Math.max(0, fn(x / 100)),
    positionYToPixels: (y: number) => y * 100,
    pixelsToPositionY: (y: number, fn: (n: number) => number) => Math.max(0, fn(y / 100)),
    findItemWithItem: () => false,
    findItemsWithItem: () => [],
    checkGridCollision: () => false,
    checkCollisionTwoItems: () => false,
    el: gridEl,
    renderer,
    gridRenderer,
    cdRef: Object.create(ChangeDetectorRef.prototype) as ChangeDetectorRef,
    options: optionsOverride,
    calculateLayoutDebounce: jasmine.createSpy('calculateLayoutDebounce'),
    updateGrid: updateGridSpy,
    movingItem: null,
    addItem: jasmine.createSpy('addItem'),
    removeItem: jasmine.createSpy('removeItem'),
    previewStyle: previewStyleSpy,
    mobile: false,
    curWidth: 600,
    curHeight: 600,
    columns: 6,
    rows: 6,
    curColWidth: 100,
    curRowHeight: 100,
    windowResize: null,
    setGridDimensions: jasmine.createSpy('setGridDimensions'),
    dragInProgress: false,
    emptyCell: Object.create(GridsterEmptyCell.prototype) as GridsterEmptyCell,
    compact: Object.create(GridsterCompact.prototype) as GridsterCompact,
    zone,
    gridRows: [],
    gridColumns: [],
  };

  const item: GridsterItem = { x: 0, y: 0, cols: 2, rows: 2 };
  const $item: GridsterItem = { x: 0, y: 0, cols: 2, rows: 2 };

  const itemComp: GridsterItemComponentInterface = {
    item,
    $item,
    top: 10,
    left: 10,
    width: 190,
    height: 190,
    drag: Object.create(GridsterDraggable.prototype) as GridsterDraggable,
    resize: Object.create(GridsterResizable.prototype) as GridsterResizable,
    notPlaced: false,
    updateOptions: jasmine.createSpy('updateOptions'),
    itemChanged: jasmine.createSpy('itemChanged'),
    setSize: setSizeSpy,
    checkItemChanges: checkItemChangesSpy,
    canBeDragged: () => true,
    canBeResized: () => true,
    bringToFront: jasmine.createSpy('bringToFront'),
    sendToBack: jasmine.createSpy('sendToBack'),
    el: itemEl,
    gridster,
    renderer,
  };

  gridster.grid.push(itemComp);
  return {
    renderer,
    zone,
    gridEl,
    gridster,
    itemComp,
    updateGridSpy,
    previewStyleSpy,
    setSizeSpy,
    checkItemChangesSpy,
  };
}

function createMouseEvent(
  clientX: number,
  clientY: number,
  targetClassName = '',
): {
  which: number;
  clientX: number;
  clientY: number;
  target: HTMLElement;
  currentTarget: HTMLElement;
  stopPropagation: jasmine.Spy;
  preventDefault: jasmine.Spy;
} {
  const target = document.createElement('div');
  if (targetClassName) {
    target.setAttribute('class', targetClassName);
  }
  return {
    which: 1,
    clientX,
    clientY,
    target,
    currentTarget: target,
    stopPropagation: jasmine.createSpy('stopPropagation'),
    preventDefault: jasmine.createSpy('preventDefault'),
  };
}

describe('Wave 5B-1 Batch D4 Gridster lifecycle regressions', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  // ---------------------------------------------------------------------------
  // Item 9: T3_ts_dui-S09-05 (GridsterDraggable.destroy & async stop)
  // ---------------------------------------------------------------------------
  describe('Item 9: GridsterDraggable destroy and async stop safety (T3_ts_dui-S09-05)', () => {
    it('negative/leak: destroy mid-drag unbinds all global listeners, cancels rAF & auto-scroll, and resets state', () => {
      jest.useFakeTimers();
      const h = createGridsterHarness({ disableScrollVertical: false });
      h.itemComp.top = 400; // near bottom edge (400 + 190 = 590 vs 600 height) to start scroll interval
      const rafCallbacks: FrameRequestCallback[] = [];
      const rafSpy = spyOn(globalThis, 'requestAnimationFrame').and.callFake((cb: FrameRequestCallback) => {
        rafCallbacks.push(cb);
        return 42;
      });
      const cancelRafSpy = spyOn(globalThis, 'cancelAnimationFrame');

      const draggable = new GridsterDraggable(h.itemComp, h.gridster, h.zone);
      draggable.toggle();
      expect(h.renderer.activeListeners.length).toBe(2); // mousedown + touchstart

      draggable.dragStart(createMouseEvent(20, 410));
      expect(h.renderer.activeListeners.length).toBe(9); // 2 host + 7 active drag listeners
      expect(h.gridster.dragInProgress).toBe(true);

      draggable.dragMove(createMouseEvent(20, 460));
      expect(rafSpy).toHaveBeenCalledTimes(1);

      draggable.destroy();

      expect(h.renderer.activeListeners.length).toBe(0);
      expect(cancelRafSpy).toHaveBeenCalledWith(42);
      expect(h.gridster.dragInProgress).toBe(false);
      expect(h.gridster.movingItem).toBeNull();
      expect(h.renderer.removedClasses).toContain('gridster-item-moving');

      // Advancing timers must not trigger leaked auto-scroll interval or throw
      const scrollTopBefore = h.gridEl.scrollTop;
      expect(() => jest.advanceTimersByTime(300)).not.toThrow();
      expect(h.gridEl.scrollTop).toBe(scrollTopBefore);

      // Even if a stale rAF callback fires anyway, it must not throw
      expect(() => rafCallbacks.forEach((cb) => cb(0))).not.toThrow();
    });

    it('negative/leak: destroy during dragStartDelay clears timeout and unbinds all 6 global delay listeners', () => {
      jest.useFakeTimers();
      const h = createGridsterHarness({ draggable: { delayStart: 500 } });
      const draggable = new GridsterDraggable(h.itemComp, h.gridster, h.zone);

      draggable.dragStartDelay(createMouseEvent(10, 10));
      expect(h.renderer.activeListeners.length).toBe(6);

      draggable.destroy();
      expect(h.renderer.activeListeners.length).toBe(0);

      expect(() => jest.advanceTimersByTime(600)).not.toThrow();
      expect(h.gridster.dragInProgress).toBe(false);
    });

    it('negative/race: async draggable.stop resolving or rejecting after destroy does not throw', async () => {
      let resolveStop: (() => void) | undefined;
      let rejectStop: ((err: Error) => void) | undefined;

      const h1 = createGridsterHarness({
        draggable: {
          stop: () =>
            new Promise<void>((resolve) => {
              resolveStop = resolve;
            }),
        },
      });
      const d1 = new GridsterDraggable(h1.itemComp, h1.gridster, h1.zone);
      d1.dragStart(createMouseEvent(10, 10));
      d1.dragStop(createMouseEvent(50, 50));
      d1.destroy();
      expect(h1.gridster.movingItem).toBeNull();

      resolveStop?.();
      await Promise.resolve();
      await Promise.resolve();
      expect(h1.setSizeSpy).not.toHaveBeenCalled();
      expect(h1.gridster.movingItem).toBeNull();

      const h2 = createGridsterHarness({
        draggable: {
          stop: () =>
            new Promise<void>((_resolve, reject) => {
              rejectStop = reject;
            }),
        },
      });
      const d2 = new GridsterDraggable(h2.itemComp, h2.gridster, h2.zone);
      d2.dragStart(createMouseEvent(10, 10));
      d2.dragStop(createMouseEvent(50, 50));
      d2.destroy();
      expect(h2.gridster.movingItem).toBeNull();

      rejectStop?.(new Error('cancelled'));
      await Promise.resolve();
      await Promise.resolve();
      expect(h2.setSizeSpy).not.toHaveBeenCalled();
      expect(h2.gridster.movingItem).toBeNull();
    });

    it('negative/leak: synchronous stop() -> destroy() clears movingItem before previewStyle and schedules no dangling timer', () => {
      jest.useFakeTimers();
      let draggableRef: GridsterDraggable | undefined;
      const previewMovingStates: Array<GridsterItem | null> = [];
      const h = createGridsterHarness({
        draggable: {
          stop: () => {
            draggableRef?.destroy();
            return Promise.resolve();
          },
        },
      });
      h.previewStyleSpy.and.callFake(() => {
        previewMovingStates.push(h.gridster.movingItem);
      });
      const draggable = new GridsterDraggable(h.itemComp, h.gridster, h.zone);
      draggableRef = draggable;

      draggable.dragStart(createMouseEvent(10, 10));
      expect(h.gridster.movingItem).toBe(h.itemComp.$item);

      draggable.dragStop(createMouseEvent(50, 50));

      expect(h.gridster.movingItem).toBeNull();
      expect(previewMovingStates[previewMovingStates.length - 1]).toBeNull();
      expect(jest.getTimerCount()).toBe(0);
      expect(() => jest.runAllTimers()).not.toThrow();
    });

    it('negative/leak: pre-timeout microtask destroy() after dragStop clears movingItem and cancels pending dragStopTimeout', async () => {
      jest.useFakeTimers();
      const previewMovingStates: Array<GridsterItem | null> = [];
      const h = createGridsterHarness({
        draggable: {
          stop: () => Promise.resolve(),
        },
      });
      h.previewStyleSpy.and.callFake(() => {
        previewMovingStates.push(h.gridster.movingItem);
      });
      const draggable = new GridsterDraggable(h.itemComp, h.gridster, h.zone);

      draggable.dragStart(createMouseEvent(10, 10));
      draggable.dragStop(createMouseEvent(50, 50));
      expect(jest.getTimerCount()).toBe(1);

      // Simulate destroy running in a Promise microtask before setTimeout(0) fires
      await Promise.resolve();
      draggable.destroy();

      expect(h.gridster.movingItem).toBeNull();
      expect(previewMovingStates[previewMovingStates.length - 1]).toBeNull();
      expect(jest.getTimerCount()).toBe(0);
    });

    it('negative/leak: itemChangeCallback destroying item synchronously during makeDrag clears movingItem and skips timer', () => {
      jest.useFakeTimers();
      const h = createGridsterHarness();
      const draggable = new GridsterDraggable(h.itemComp, h.gridster, h.zone);
      h.checkItemChangesSpy.and.callFake(() => {
        draggable.destroy();
      });

      draggable.dragStart(createMouseEvent(10, 10));
      draggable.dragStop(createMouseEvent(50, 50));

      expect(h.gridster.movingItem).toBeNull();
      expect(jest.getTimerCount()).toBe(0);
    });

    it('positive: destroying an unrelated idle item does not clear another actively dragged item movingItem', () => {
      const h = createGridsterHarness();
      const activeDraggable = new GridsterDraggable(h.itemComp, h.gridster, h.zone);
      const otherItemComp: GridsterItemComponentInterface = {
        ...h.itemComp,
        item: { x: 2, y: 0, cols: 1, rows: 1 },
        $item: { x: 2, y: 0, cols: 1, rows: 1 },
        el: document.createElement('div'),
      };
      const idleDraggable = new GridsterDraggable(otherItemComp, h.gridster, h.zone);

      activeDraggable.dragStart(createMouseEvent(10, 10));
      expect(h.gridster.movingItem).toBe(h.itemComp.$item);

      idleDraggable.destroy();
      expect(h.gridster.movingItem).toBe(h.itemComp.$item);
      expect(h.gridster.dragInProgress).toBe(true);

      activeDraggable.destroy();
      expect(h.gridster.movingItem).toBeNull();
    });

    it('positive: normal dragStart -> dragMove -> dragStop commits changes and cleans up', () => {
      jest.useFakeTimers();
      const h = createGridsterHarness();
      const draggable = new GridsterDraggable(h.itemComp, h.gridster, h.zone);

      draggable.dragStart(createMouseEvent(10, 10));
      expect(h.gridster.dragInProgress).toBe(true);

      draggable.dragStop(createMouseEvent(20, 20));
      expect(h.gridster.dragInProgress).toBe(false);
      expect(h.renderer.activeListeners.length).toBe(0);
      expect(h.setSizeSpy).toHaveBeenCalledTimes(1);
      expect(h.checkItemChangesSpy).toHaveBeenCalledTimes(1);

      jest.runAllTimers();
      expect(h.gridster.movingItem).toBeNull();
    });
  });

  // ---------------------------------------------------------------------------
  // Item 10: T3_ts_dui-S09-06 (GridsterResizable.destroy & dragStop timeout)
  // ---------------------------------------------------------------------------
  describe('Item 10: GridsterResizable destroy and dragStop safety (T3_ts_dui-S09-06)', () => {
    it('negative/leak: destroy mid-resize unbinds all global listeners, cancels rAF & auto-scroll, and resets state', () => {
      jest.useFakeTimers();
      const h = createGridsterHarness({ disableScrollVertical: false });
      h.itemComp.top = 400;
      const rafSpy = spyOn(globalThis, 'requestAnimationFrame').and.returnValue(77);
      const cancelRafSpy = spyOn(globalThis, 'cancelAnimationFrame');

      const resizable = new GridsterResizable(h.itemComp, h.gridster, h.zone);
      resizable.dragStart(createMouseEvent(200, 580, 'handle-se'));
      expect(h.renderer.activeListeners.length).toBe(7);
      expect(h.gridster.dragInProgress).toBe(true);

      resizable.dragMove(createMouseEvent(250, 595, 'handle-se'));
      expect(rafSpy).toHaveBeenCalledTimes(1);

      resizable.destroy();

      expect(h.renderer.activeListeners.length).toBe(0);
      expect(cancelRafSpy).toHaveBeenCalledWith(77);
      expect(h.gridster.dragInProgress).toBe(false);
      expect(h.gridster.movingItem).toBeNull();
      expect(h.renderer.removedClasses).toContain('gridster-item-resizing');

      const scrollTopBefore = h.gridEl.scrollTop;
      expect(() => jest.advanceTimersByTime(300)).not.toThrow();
      expect(h.gridEl.scrollTop).toBe(scrollTopBefore);
    });

    it('negative/leak: destroy during dragStartDelay clears timeout and unbinds all 6 delay listeners', () => {
      jest.useFakeTimers();
      const h = createGridsterHarness({ resizable: { delayStart: 400 } });
      const resizable = new GridsterResizable(h.itemComp, h.gridster, h.zone);

      resizable.dragStartDelay(createMouseEvent(200, 200, 'handle-se'));
      expect(h.renderer.activeListeners.length).toBe(6);

      resizable.destroy();
      expect(h.renderer.activeListeners.length).toBe(0);

      expect(() => jest.advanceTimersByTime(500)).not.toThrow();
      expect(h.gridster.dragInProgress).toBe(false);
    });

    it('negative/crash: synchronous stop() -> destroy() clears movingItem, removes resizing class, and schedules no dangling timer', async () => {
      jest.useFakeTimers();
      let resizableRef: GridsterResizable | undefined;
      const previewMovingStates: Array<GridsterItem | null> = [];
      const h = createGridsterHarness({
        resizable: {
          stop: () => {
            resizableRef?.destroy();
            return Promise.resolve();
          },
        },
      });
      h.previewStyleSpy.and.callFake(() => {
        previewMovingStates.push(h.gridster.movingItem);
      });
      const resizable = new GridsterResizable(h.itemComp, h.gridster, h.zone);
      resizableRef = resizable;

      resizable.dragStart(createMouseEvent(200, 200, 'handle-se'));
      expect(h.gridster.movingItem).toBe(h.itemComp.$item);
      expect(h.renderer.addedClasses).toContain('gridster-item-resizing');

      resizable.dragStop(createMouseEvent(250, 250, 'handle-se'));

      expect(h.gridster.movingItem).toBeNull();
      expect(h.renderer.removedClasses).toContain('gridster-item-resizing');
      expect(previewMovingStates[previewMovingStates.length - 1]).toBeNull();
      expect(jest.getTimerCount()).toBe(0);

      await Promise.resolve();
      await Promise.resolve();
      expect(() => jest.runAllTimers()).not.toThrow();
      expect(h.setSizeSpy).not.toHaveBeenCalled();
    });

    it('negative/leak: pre-timeout microtask destroy() after dragStop clears movingItem, removes resizing class, and cancels timer', async () => {
      jest.useFakeTimers();
      const previewMovingStates: Array<GridsterItem | null> = [];
      const h = createGridsterHarness({
        resizable: {
          stop: () => Promise.resolve(),
        },
      });
      h.previewStyleSpy.and.callFake(() => {
        previewMovingStates.push(h.gridster.movingItem);
      });
      const resizable = new GridsterResizable(h.itemComp, h.gridster, h.zone);

      resizable.dragStart(createMouseEvent(200, 200, 'handle-se'));
      resizable.dragStop(createMouseEvent(250, 250, 'handle-se'));
      expect(jest.getTimerCount()).toBe(1);

      // Simulate destroy running in a Promise microtask before setTimeout(0) fires
      await Promise.resolve();
      resizable.destroy();

      expect(h.gridster.movingItem).toBeNull();
      expect(h.renderer.removedClasses).toContain('gridster-item-resizing');
      expect(previewMovingStates[previewMovingStates.length - 1]).toBeNull();
      expect(jest.getTimerCount()).toBe(0);
    });

    it('negative/leak: itemChangeCallback destroying item synchronously during makeResize clears movingItem, removes resizing class, and skips timer', () => {
      jest.useFakeTimers();
      const h = createGridsterHarness();
      const resizable = new GridsterResizable(h.itemComp, h.gridster, h.zone);
      h.checkItemChangesSpy.and.callFake(() => {
        resizable.destroy();
      });

      resizable.dragStart(createMouseEvent(200, 200, 'handle-se'));
      resizable.dragStop(createMouseEvent(250, 250, 'handle-se'));

      expect(h.gridster.movingItem).toBeNull();
      expect(h.renderer.removedClasses).toContain('gridster-item-resizing');
      expect(jest.getTimerCount()).toBe(0);
    });

    it('positive: destroying an unrelated idle item does not clear another actively resized item movingItem', () => {
      const h = createGridsterHarness();
      const activeResizable = new GridsterResizable(h.itemComp, h.gridster, h.zone);
      const otherItemComp: GridsterItemComponentInterface = {
        ...h.itemComp,
        item: { x: 2, y: 0, cols: 1, rows: 1 },
        $item: { x: 2, y: 0, cols: 1, rows: 1 },
        el: document.createElement('div'),
      };
      const idleResizable = new GridsterResizable(otherItemComp, h.gridster, h.zone);

      activeResizable.dragStart(createMouseEvent(200, 200, 'handle-se'));
      expect(h.gridster.movingItem).toBe(h.itemComp.$item);

      idleResizable.destroy();
      expect(h.gridster.movingItem).toBe(h.itemComp.$item);
      expect(h.gridster.dragInProgress).toBe(true);
      expect(h.renderer.removedClasses).not.toContain('gridster-item-resizing');

      activeResizable.destroy();
      expect(h.gridster.movingItem).toBeNull();
      expect(h.renderer.removedClasses).toContain('gridster-item-resizing');
    });

    it('positive: normal resize lifecycle updates size, removes resizing class, and clears movingItem', () => {
      jest.useFakeTimers();
      const h = createGridsterHarness();
      const resizable = new GridsterResizable(h.itemComp, h.gridster, h.zone);

      resizable.dragStart(createMouseEvent(200, 200, 'handle-se'));
      expect(h.gridster.dragInProgress).toBe(true);
      expect(h.renderer.addedClasses).toContain('gridster-item-resizing');

      resizable.dragStop(createMouseEvent(260, 260, 'handle-se'));
      expect(h.gridster.dragInProgress).toBe(false);
      expect(h.renderer.activeListeners.length).toBe(0);
      expect(h.setSizeSpy).toHaveBeenCalledTimes(1);
      expect(h.checkItemChangesSpy).toHaveBeenCalledTimes(1);

      jest.runAllTimers();
      expect(h.renderer.removedClasses).toContain('gridster-item-resizing');
      expect(h.gridster.movingItem).toBeNull();
    });
  });
});

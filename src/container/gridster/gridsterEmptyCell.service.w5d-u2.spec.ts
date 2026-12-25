/**
 * @fileoverview Regression tests for GridsterEmptyCell.destroy() host and window listener cleanup (W5D-U2 / T3_ts_dui-S09-07).
 * @zh GridsterEmptyCell.destroy() 解绑全部宿主与 window 级事件监听器的回归测试（W5D-U2 / T3_ts_dui-S09-07）。
 */

import { ChangeDetectorRef, NgZone, Renderer2 } from '@angular/core';
import { GridsterComponentInterface } from './gridster.interface';
import { GridsterCompact } from './gridsterCompact.service';
import { DirTypes, GridsterConfig } from './gridsterConfig.interface';
import { GridsterConfigS } from './gridsterConfigS.interface';
import { GridsterEmptyCell } from './gridsterEmptyCell.service';
import { GridsterItem } from './gridsterItem.interface';
import { GridsterRenderer } from './gridsterRenderer.service';

declare const jest: {
  useFakeTimers(): void;
  useRealTimers(): void;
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

  get activeListeners(): ListenerRecord[] {
    return this.listeners.filter((l: ListenerRecord) => !l.removed);
  }

  destroy(): void {}
  createElement(): unknown { return document.createElement('div'); }
  createComment(): unknown { return document.createComment(''); }
  createText(value: string): unknown { return document.createTextNode(value); }
  appendChild(): void {}
  insertBefore(): void {}
  removeChild(): void {}
  selectRootElement(): unknown { return document.body; }
  parentNode(): unknown { return null; }
  nextSibling(): unknown { return null; }
  setAttribute(): void {}
  removeAttribute(): void {}
  addClass(): void {}
  removeClass(): void {}
  setStyle(): void {}
  removeStyle(): void {}
  setProperty(): void {}
  setValue(): void {}
  listen(target: unknown, eventName: string, callback: (event: unknown) => boolean | void): () => void {
    const rec: ListenerRecord = { target, eventName, callback, removed: false };
    this.listeners.push(rec);
    return () => {
      rec.removed = true;
    };
  }
}

interface FakeEmptyCellEvent {
  buttons: number;
  clientX: number;
  clientY: number;
  target: HTMLElement;
  currentTarget: HTMLElement;
  preventDefault: jasmine.Spy;
  stopPropagation: jasmine.Spy;
}

function makePointerEvent(clientX: number, clientY: number, el: HTMLElement): FakeEmptyCellEvent {
  return {
    buttons: 1,
    clientX,
    clientY,
    target: el,
    currentTarget: el,
    preventDefault: jasmine.createSpy('preventDefault'),
    stopPropagation: jasmine.createSpy('stopPropagation')
  };
}

function createHarness() {
  const renderer = new TrackingRenderer();
  const zone = new NgZone({ enableLongStackTrace: false });
  const gridEl = document.createElement('div');
  Object.defineProperty(gridEl, 'getBoundingClientRect', {
    value: () => ({ left: 0, top: 0, width: 600, height: 600, right: 600, bottom: 600, x: 0, y: 0, toJSON: () => ({}) })
  });
  Object.defineProperty(gridEl, 'scrollLeft', { value: 0, configurable: true });
  Object.defineProperty(gridEl, 'scrollTop', { value: 0, configurable: true });

  const previewStyleSpy = jasmine.createSpy('previewStyle');
  const markForCheckSpy = jasmine.createSpy('markForCheck');
  const dragCallbackSpy = jasmine.createSpy('emptyCellDragCallback');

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
      delayStart: 0,
      ignoreContentClass: 'gridster-item-content',
      ignoreContent: false,
      dragHandleClass: 'drag-handler',
      dropOverItems: false,
      dropOverItemsCallback: () => undefined
    },
    resizable: {
      enabled: true,
      delayStart: 0,
      handles: { s: true, e: true, n: true, w: true, se: true, ne: true, sw: true, nw: true }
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
    disableScrollHorizontal: true,
    disableScrollVertical: true,
    disableAutoPositionOnConflict: false,
    dirType: DirTypes.LTR,
    enableEmptyCellClick: true,
    enableEmptyCellContextMenu: true,
    enableEmptyCellDrop: true,
    enableEmptyCellDrag: true,
    enableOccupiedCellDrop: false,
    emptyCellDragMaxCols: 10,
    emptyCellDragMaxRows: 10,
    ignoreMarginInRow: false,
    api: {
      resize: () => undefined,
      optionsChanged: () => undefined,
      getNextPossiblePosition: () => false,
      getFirstPossiblePosition: (item: GridsterItem) => item,
      getLastPossiblePosition: (item: GridsterItem) => item
    },
    baseLayerIndex: 1,
    maxLayerIndex: 2,
    defaultLayerIndex: 1,
    allowMultiLayer: false
  };

  const options: GridsterConfig = {
    emptyCellClickCallback: jasmine.createSpy('emptyCellClickCallback'),
    emptyCellContextMenuCallback: jasmine.createSpy('emptyCellContextMenuCallback'),
    emptyCellDropCallback: jasmine.createSpy('emptyCellDropCallback'),
    emptyCellDragCallback: dragCallbackSpy
  };

  const gridRenderer = Object.assign(
    Object.create(GridsterRenderer.prototype) as GridsterRenderer,
    {
      getLeftMargin: () => 0,
      getTopMargin: () => 0
    }
  );

  const cdRef = Object.assign(
    Object.create(ChangeDetectorRef.prototype) as ChangeDetectorRef,
    { markForCheck: markForCheckSpy }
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
    cdRef,
    options,
    calculateLayoutDebounce: jasmine.createSpy('calculateLayoutDebounce'),
    updateGrid: jasmine.createSpy('updateGrid'),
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
    gridColumns: []
  };

  const emptyCell = new GridsterEmptyCell(gridster);
  gridster.emptyCell = emptyCell;
  return { renderer, gridEl, gridster, emptyCell, previewStyleSpy, dragCallbackSpy, markForCheckSpy };
}

describe('GridsterEmptyCell (W5D-U2 / T3_ts_dui-S09-07)', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('normal empty-cell drag registers and unbinds all 4 window listeners on mouseup and invokes callback', () => {
    jest.useFakeTimers();
    const { renderer, gridEl, emptyCell, dragCallbackSpy, markForCheckSpy } = createHarness();
    emptyCell.updateOptions();
    expect(renderer.activeListeners.length).toBe(8); // 7 host + 1 document dragend

    emptyCell.emptyCellMouseDown(makePointerEvent(50, 50, gridEl));
    expect(renderer.activeListeners.length).toBe(12); // + 4 window drag listeners

    emptyCell.emptyCellMouseMove(makePointerEvent(250, 150, gridEl));
    emptyCell.emptyCellMouseUp(makePointerEvent(250, 150, gridEl));

    expect(renderer.activeListeners.length).toBe(8); // 4 window listeners unbound
    expect(dragCallbackSpy).toHaveBeenCalledTimes(1);
    expect(markForCheckSpy).toHaveBeenCalledTimes(1);

    jest.runAllTimers();
    emptyCell.destroy();
    expect(renderer.activeListeners.length).toBe(0);
  });

  it('destroy() mid-drag unbinds all 7 host, 1 document, and 4 window listeners without throwing on repeat destroy or stale callbacks', () => {
    const { renderer, gridEl, emptyCell } = createHarness();
    emptyCell.updateOptions();
    emptyCell.emptyCellMouseDown(makePointerEvent(50, 50, gridEl));
    expect(renderer.activeListeners.length).toBe(12);

    emptyCell.destroy();

    expect(renderer.activeListeners.length).toBe(0);
    expect(emptyCell.emptyCellClick).toBeNull();
    expect(emptyCell.emptyCellClickTouch).toBeNull();
    expect(emptyCell.emptyCellContextMenu).toBeNull();
    expect(emptyCell.emptyCellDrop).toBeNull();
    expect(emptyCell.emptyCellMove).toBeNull();
    expect(emptyCell.emptyCellDrag).toBeNull();
    expect(emptyCell.emptyCellDragTouch).toBeNull();
    expect(emptyCell.emptyCellExit).toBeNull();
    expect(emptyCell.emptyCellMMove).toBeNull();
    expect(emptyCell.emptyCellMMoveTouch).toBeNull();
    expect(emptyCell.emptyCellUp).toBeNull();
    expect(emptyCell.emptyCellUpTouch).toBeNull();

    // Double destroy and stale event calls after destroy must be safe
    expect(() => emptyCell.destroy()).not.toThrow();
    expect(() => emptyCell.emptyCellMouseMove(makePointerEvent(150, 150, gridEl))).not.toThrow();
    expect(() => emptyCell.emptyCellMouseUp(makePointerEvent(150, 150, gridEl))).not.toThrow();
  });

  it('disabling enableEmptyCellDrag mid-drag unbinds active window listeners and destroy cancels pending mouseUp timer', () => {
    jest.useFakeTimers();
    const { renderer, gridEl, gridster, emptyCell } = createHarness();
    emptyCell.updateOptions();
    emptyCell.emptyCellMouseDown(makePointerEvent(50, 50, gridEl));
    expect(renderer.activeListeners.length).toBe(12);

    // Disable drag option while dragging -> window listeners + drag host listeners must be unbound
    gridster.$options.enableEmptyCellDrag = false;
    emptyCell.updateOptions();
    expect(renderer.activeListeners.filter((l: ListenerRecord) => l.target === 'window').length).toBe(0);

    // Re-enable, start drag, finish drag (schedules setTimeout), then destroy before timer fires
    gridster.$options.enableEmptyCellDrag = true;
    emptyCell.updateOptions();
    emptyCell.emptyCellMouseDown(makePointerEvent(50, 50, gridEl));
    emptyCell.emptyCellMouseUp(makePointerEvent(150, 150, gridEl));
    expect(jest.getTimerCount()).toBe(1);

    emptyCell.destroy();
    expect(jest.getTimerCount()).toBe(0);
    expect(renderer.activeListeners.length).toBe(0);
  });
});

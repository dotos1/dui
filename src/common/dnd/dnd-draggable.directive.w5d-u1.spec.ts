/**
 * @fileoverview Regression tests for DndDraggableDirective.onDragEnd guard and one-shot drag listener cleanup (T3_ts_dui-S03-07).
 * @zh DndDraggableDirective.onDragEnd 守卫与一次性 drag 监听器清理回归测试（T3_ts_dui-S03-07）。
 */

import { ElementRef, NgZone, Renderer2 } from '@angular/core';
import { DndDraggableDirective } from './dnd-draggable.directive';
import { DndHandleDirective } from './dnd-handle.directive';
import { dndState, endDrag, setDropEffect, startDrag } from './dnd-state';
import { DndEvent } from './dnd-utils';

function createMockDragEvent(type: string, withHandle = false): DndEvent {
  const dataStore = new Map<string, string>();
  const dataTransfer: Pick<
    DataTransfer,
    'effectAllowed' | 'dropEffect' | 'types' | 'getData' | 'setData' | 'setDragImage'
  > = {
    effectAllowed: 'all',
    dropEffect: 'none',
    types: [],
    getData: (mime: string) => dataStore.get(mime) ?? '',
    setData: (mime: string, val: string) => {
      dataStore.set(mime, val);
    },
    setDragImage: () => {},
  };

  const ev = new Event(type, { bubbles: true, cancelable: true }) as DndEvent;
  Object.defineProperty(ev, 'dataTransfer', { value: dataTransfer, configurable: true });
  if (withHandle) {
    ev._dndUsingHandle = true;
  }
  return ev;
}

describe('DndDraggableDirective onDragEnd guard and listener cleanup (T3_ts_dui-S03-07)', () => {
  let hostEl: HTMLDivElement;
  let addClassSpy: jasmine.Spy;
  let removeClassSpy: jasmine.Spy;
  let listenDisposeSpy: jasmine.Spy;
  let capturedDragCallback: (() => void) | null;
  let directive: DndDraggableDirective;

  beforeEach(() => {
    hostEl = document.createElement('div');
    addClassSpy = jasmine.createSpy('addClass');
    removeClassSpy = jasmine.createSpy('removeClass');
    listenDisposeSpy = jasmine.createSpy('unregisterDragOnce');
    capturedDragCallback = null;

    const renderer: Renderer2 = Object.assign(Object.create(Renderer2.prototype), {
      addClass: addClassSpy,
      removeClass: removeClassSpy,
      listen: (_target: EventTarget, eventName: string, callback: () => void): (() => void) => {
        if (eventName === 'drag') {
          capturedDragCallback = callback;
        }
        return listenDisposeSpy;
      },
    });
    const ngZone = new NgZone({ enableLongStackTrace: false });
    directive = new DndDraggableDirective(new ElementRef(hostEl), renderer, ngZone);
    directive.dndDraggable = { id: 1 };
    directive.dndType = 'card';
  });

  afterEach(() => {
    directive.ngOnDestroy();
    endDrag();
  });

  it('runs full drag lifecycle normally and emits drop-effect event plus dndEnd', () => {
    const copied: DragEvent[] = [];
    const ended: DragEvent[] = [];
    directive.dndCopied.subscribe((e: DragEvent) => copied.push(e));
    directive.dndEnd.subscribe((e: DragEvent) => ended.push(e));

    const startEv = createMockDragEvent('dragstart');
    expect(directive.onDragStart(startEv)).toBe(true);
    expect(dndState.isDragging).toBe(true);
    expect(capturedDragCallback).not.toBeNull();

    // First drag event applies source class and disposes the one-shot listener
    capturedDragCallback!();
    expect(addClassSpy).toHaveBeenCalledWith(hostEl, 'dndDraggingSource');
    expect(listenDisposeSpy).toHaveBeenCalledTimes(1);

    setDropEffect(startEv, 'copy');
    const endEv = createMockDragEvent('dragend');
    directive.onDragEnd(endEv);

    expect(copied.length).toBe(1);
    expect(ended.length).toBe(1);
    expect(dndState.isDragging).toBe(false);
    expect(removeClassSpy).toHaveBeenCalledWith(hostEl, 'dndDragging');
  });

  it('ignores bubbled child dragend when disabled or handle-gated without crashing or corrupting dndState', () => {
    // Establish an active external drag state to verify it is NOT wiped by an unrelated bubbled dragend
    const activeStartEv = createMockDragEvent('dragstart');
    startDrag(activeStartEv, 'move', 'other-item');

    const canceled: DragEvent[] = [];
    const ended: DragEvent[] = [];
    directive.dndCanceled.subscribe((e: DragEvent) => canceled.push(e));
    directive.dndEnd.subscribe((e: DragEvent) => ended.push(e));

    // Case 1: dragging disabled
    directive.dndDisableIf = true;
    expect(directive.onDragStart(createMockDragEvent('dragstart'))).toBe(false);

    const bubbledEnd1 = createMockDragEvent('dragend');
    expect(() => directive.onDragEnd(bubbledEnd1)).not.toThrow();
    expect(canceled.length).toBe(0);
    expect(ended.length).toBe(0);
    expect(dndState.isDragging).toBe(true);
    expect(dndState.type).toBe('other-item');
    expect(removeClassSpy).not.toHaveBeenCalledWith(undefined, 'dndDragging');

    // Case 2: dndHandle configured, drag started from non-handle child element
    directive.dndDisableIf = false;
    const handle = new DndHandleDirective(directive);
    expect(handle).toBeTruthy();
    expect(directive.onDragStart(createMockDragEvent('dragstart', false))).toBe(false);

    const bubbledEnd2 = createMockDragEvent('dragend');
    expect(() => directive.onDragEnd(bubbledEnd2)).not.toThrow();
    expect(canceled.length).toBe(0);
    expect(ended.length).toBe(0);
    expect(dndState.isDragging).toBe(true);
    expect(dndState.type).toBe('other-item');
  });

  it('disposes the one-shot drag listener on onDragEnd and ngOnDestroy even if no drag event ever fired', () => {
    // Case 1: dragstart -> immediate dragend without any drag event
    expect(directive.onDragStart(createMockDragEvent('dragstart'))).toBe(true);
    expect(listenDisposeSpy).not.toHaveBeenCalled();

    directive.onDragEnd(createMockDragEvent('dragend'));
    expect(listenDisposeSpy).toHaveBeenCalledTimes(1);

    // Case 2: dragstart -> ngOnDestroy without drag or dragend
    listenDisposeSpy.calls.reset();
    expect(directive.onDragStart(createMockDragEvent('dragstart'))).toBe(true);
    expect(listenDisposeSpy).not.toHaveBeenCalled();

    directive.ngOnDestroy();
    expect(listenDisposeSpy).toHaveBeenCalledTimes(1);
    expect(dndState.isDragging).toBe(false);
  });
});

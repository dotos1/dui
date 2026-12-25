/**
 * @fileoverview Regression tests for ResizableDraggableDialog window listener cleanup, user-select restoration, afterClosed auto-detach, and null wrapper guards (T3_ts_dui-S03-03).
 * @zh ResizableDraggableDialog 全局窗口指针监听清理、user-select 恢复、afterClosed 自动卸载与空容器判空回归测试（T3_ts_dui-S03-03）。
 */

import { DragRef } from '@angular/cdk/drag-drop';
import { Renderer2 } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { Subject } from 'rxjs';
import { ResizableDraggableDialog } from './resizable-draggable-dialog';

interface DialogTestHarness {
  dialog: ResizableDraggableDialog;
  viewport: HTMLDivElement;
  wrapper: HTMLDivElement;
  container: HTMLDivElement;
  afterClosed$: Subject<void>;
  updateSizeSpy: jasmine.Spy;
  updatePositionSpy: jasmine.Spy;
  setFreeDragPositionSpy: jasmine.Spy;
  cleanupDom: () => void;
}

function createDomRenderer(): Renderer2 {
  const proto: Renderer2 = Object.create(Renderer2.prototype);
  return Object.assign(proto, {
    createElement: (name: string): HTMLElement => document.createElement(name),
    createText: (value: string): Text => document.createTextNode(value),
    appendChild: (parent: Node, child: Node): void => {
      parent.appendChild(child);
    },
    removeChild: (parent: Node, child: Node): void => {
      if (child.parentNode === parent) {
        parent.removeChild(child);
      }
    },
    addClass: (el: HTMLElement, name: string): void => {
      el.classList.add(name);
    },
    setStyle: (el: HTMLElement, style: string, value: string): void => {
      el.style.setProperty(style, String(value));
    },
    removeStyle: (el: HTMLElement, style: string): void => {
      el.style.removeProperty(style);
    },
  });
}

function createPointerEvent(type: string, init: { pageX?: number; pageY?: number; button?: number } = {}): MouseEvent {
  const ev = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    button: init.button ?? 0,
  });
  Object.defineProperty(ev, 'pageX', { value: init.pageX ?? 100 });
  Object.defineProperty(ev, 'pageY', { value: init.pageY ?? 100 });
  return ev;
}

function createHarness(dialogId: string): DialogTestHarness {
  const viewport = document.createElement('div');
  const wrapper = document.createElement('div');
  const container = document.createElement('div');
  container.id = dialogId;
  wrapper.style.width = '400px';
  wrapper.style.height = '300px';
  wrapper.appendChild(container);
  viewport.appendChild(wrapper);
  document.body.appendChild(viewport);

  spyOn(viewport, 'getBoundingClientRect').and.returnValue({
    top: 0,
    left: 0,
    right: 1200,
    bottom: 800,
    width: 1200,
    height: 800,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  });
  spyOn(wrapper, 'getBoundingClientRect').and.returnValue({
    top: 100,
    left: 100,
    right: 500,
    bottom: 400,
    width: 400,
    height: 300,
    x: 100,
    y: 100,
    toJSON: () => ({}),
  });

  const afterClosed$ = new Subject<void>();
  const updateSizeSpy = jasmine.createSpy('updateSize');
  const updatePositionSpy = jasmine.createSpy('updatePosition');
  const setFreeDragPositionSpy = jasmine.createSpy('setFreeDragPosition');

  const dialogRef: MatDialogRef<unknown> = Object.assign(Object.create(MatDialogRef.prototype), {
    id: dialogId,
    updatePosition: updatePositionSpy,
    updateSize: updateSizeSpy,
    afterClosed: () => afterClosed$.asObservable(),
  });
  const dragRef: DragRef = Object.assign(Object.create(DragRef.prototype), {
    getFreeDragPosition: () => ({ x: 100, y: 100 }),
    setFreeDragPosition: setFreeDragPositionSpy,
  });

  const renderer = createDomRenderer();
  const dialog = new ResizableDraggableDialog(document, renderer, dialogRef, dragRef);

  return {
    dialog,
    viewport,
    wrapper,
    container,
    afterClosed$,
    updateSizeSpy,
    updatePositionSpy,
    setFreeDragPositionSpy,
    cleanupDom: () => {
      dialog.detach();
      if (viewport.parentNode) {
        viewport.parentNode.removeChild(viewport);
      }
      document.body.style.removeProperty('user-select');
    },
  };
}

describe('ResizableDraggableDialog resource cleanup & null guards (T3_ts_dui-S03-03)', () => {
  let harness: DialogTestHarness;

  beforeEach(() => {
    harness = createHarness('test-resizable-dialog-' + Math.random().toString(36).slice(2));
  });

  afterEach(() => {
    harness.cleanupDom();
  });

  it('resizes normally on left-button pointerdown -> pointermove -> pointerup and restores user-select', () => {
    expect(harness.dialog.cornerElements.length).toBe(4);
    const bottomRight = harness.dialog.cornerElements[1];

    bottomRight.dispatchEvent(createPointerEvent('pointerdown', { pageX: 500, pageY: 400, button: 0 }));
    expect(document.body.style.getPropertyValue('user-select')).toBe('none');

    window.dispatchEvent(createPointerEvent('pointermove', { pageX: 550, pageY: 440 }));
    expect(harness.updateSizeSpy).toHaveBeenCalledTimes(1);

    window.dispatchEvent(createPointerEvent('pointerup'));
    expect(document.body.style.getPropertyValue('user-select')).toBe('');

    harness.updateSizeSpy.calls.reset();
    window.dispatchEvent(createPointerEvent('pointermove', { pageX: 600, pageY: 480 }));
    expect(harness.updateSizeSpy).not.toHaveBeenCalled();
  });

  it('unsubscribes active window pointer listeners and restores user-select when detach() is called mid-resize', () => {
    const corner = harness.dialog.cornerElements[1];
    corner.dispatchEvent(createPointerEvent('pointerdown', { pageX: 500, pageY: 400, button: 0 }));
    expect(document.body.style.getPropertyValue('user-select')).toBe('none');

    // Interrupt resize by detaching
    harness.dialog.detach();
    expect(document.body.style.getPropertyValue('user-select')).toBe('');
    expect(harness.dialog.cornerElements.length).toBe(0);

    harness.updateSizeSpy.calls.reset();
    harness.setFreeDragPositionSpy.calls.reset();
    window.dispatchEvent(createPointerEvent('pointermove', { pageX: 560, pageY: 460 }));
    expect(harness.updateSizeSpy).not.toHaveBeenCalled();
    expect(harness.setFreeDragPositionSpy).not.toHaveBeenCalled();
  });

  it('auto-detaches and cleans up active resize listeners when dialogRef.afterClosed() emits', () => {
    const corner = harness.dialog.cornerElements[0];
    corner.dispatchEvent(createPointerEvent('pointerdown', { pageX: 500, pageY: 100, button: 0 }));
    expect(document.body.style.getPropertyValue('user-select')).toBe('none');

    harness.afterClosed$.next();
    harness.afterClosed$.complete();

    expect(document.body.style.getPropertyValue('user-select')).toBe('');
    expect(harness.dialog.cornerElements.length).toBe(0);

    harness.updateSizeSpy.calls.reset();
    window.dispatchEvent(createPointerEvent('pointermove', { pageX: 540, pageY: 120 }));
    expect(harness.updateSizeSpy).not.toHaveBeenCalled();
  });

  it('ignores non-primary mouse buttons and deduplicates consecutive pointerdown triggers', () => {
    const corner = harness.dialog.cornerElements[1];

    // Right click must be ignored
    corner.dispatchEvent(createPointerEvent('pointerdown', { pageX: 500, pageY: 400, button: 2 }));
    expect(document.body.style.getPropertyValue('user-select')).toBe('');
    window.dispatchEvent(createPointerEvent('pointermove', { pageX: 530, pageY: 430 }));
    expect(harness.updateSizeSpy).not.toHaveBeenCalled();

    // Two consecutive left-button pointerdown events without pointerup must NOT stack listeners
    corner.dispatchEvent(createPointerEvent('pointerdown', { pageX: 500, pageY: 400, button: 0 }));
    corner.dispatchEvent(createPointerEvent('pointerdown', { pageX: 500, pageY: 400, button: 0 }));
    harness.updateSizeSpy.calls.reset();

    window.dispatchEvent(createPointerEvent('pointermove', { pageX: 530, pageY: 430 }));
    expect(harness.updateSizeSpy).toHaveBeenCalledTimes(1);
  });

  it('handles missing dialog wrapper safely during attach() and detach() after DOM removal', () => {
    // Remove container from DOM so _getDialogWrapper() returns undefined
    harness.viewport.parentNode?.removeChild(harness.viewport);

    expect(() => harness.dialog.detach()).not.toThrow();
    expect(() => harness.dialog.attach()).not.toThrow();
    expect(harness.dialog.cornerElements.length).toBe(0);
  });
});

/**
 * @fileoverview Regression tests for PanelComponent drag listener cleanup on ngOnDestroy, early-return branches, and transitionEndInternal completion (W5D-U2 / T3_ts_dui-S10-07).
 * @zh PanelComponent 销毁时解绑 document 拖拽监听器、关闭 transitionEndInternal 与早退分支不泄漏监听器的回归测试（W5D-U2 / T3_ts_dui-S10-07）。
 */

import { ChangeDetectorRef, ElementRef, Injector, Renderer2 } from '@angular/core';
import { PanelComponent } from './panel.component';

interface ListenerRecord {
  target: unknown;
  eventName: string;
  callback: (event: Event) => boolean | void;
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
  listen(target: unknown, eventName: string, callback: (event: Event) => boolean | void): () => void {
    const rec: ListenerRecord = { target, eventName, callback, removed: false };
    this.listeners.push(rec);
    return () => {
      rec.removed = true;
    };
  }
}

function fakeDetectRef(): jasmine.SpyObj<ChangeDetectorRef> {
  return jasmine.createSpyObj<ChangeDetectorRef>('ChangeDetectorRef', ['detectChanges', 'markForCheck', 'detach', 'reattach']);
}

function createAreaPanel(renderer: TrackingRenderer, injector: Injector, order: number, size: number): {
  comp: PanelComponent;
  lockSpy: jasmine.Spy;
  unlockSpy: jasmine.Spy;
} {
  const el = document.createElement('div');
  Object.defineProperty(el, 'offsetWidth', { value: 200, configurable: true });
  Object.defineProperty(el, 'offsetHeight', { value: 200, configurable: true });
  const comp = new PanelComponent(new ElementRef(el), renderer, injector, fakeDetectRef());
  comp.order = order;
  comp.size = size;
  const lockSpy = spyOn(comp, 'lockEvents').and.callThrough();
  const unlockSpy = spyOn(comp, 'unlockEvents').and.callThrough();
  return { comp, lockSpy, unlockSpy };
}

function createHostPanel(): {
  renderer: TrackingRenderer;
  panel: PanelComponent;
  areaA: { comp: PanelComponent; lockSpy: jasmine.Spy; unlockSpy: jasmine.Spy };
  areaB: { comp: PanelComponent; lockSpy: jasmine.Spy; unlockSpy: jasmine.Spy };
} {
  const renderer = new TrackingRenderer();
  const injector = Injector.create({ providers: [] });
  const hostEl = document.createElement('div');
  Object.defineProperty(hostEl, 'offsetWidth', { value: 410, configurable: true });
  Object.defineProperty(hostEl, 'offsetHeight', { value: 410, configurable: true });
  const panel = new PanelComponent(new ElementRef(hostEl), renderer, injector, fakeDetectRef());
  panel.layout = 'border';
  panel.fxLayout = 'row';

  const areaA = createAreaPanel(renderer, injector, 0, 0.5);
  const areaB = createAreaPanel(renderer, injector, 2, 0.5);
  panel.displayedAreas = [
    { comp: areaA.comp, order: 0, size: 0.5 },
    { comp: areaB.comp, order: 2, size: 0.5 }
  ];
  return { renderer, panel, areaA, areaB };
}

describe('PanelComponent drag lifecycle (W5D-U2 / T3_ts_dui-S10-07)', () => {
  it('completes normal drag lifecycle (start -> move -> mouseup) and unbinds all document listeners', () => {
    const { renderer, panel, areaA, areaB } = createHostPanel();
    let started = 0;
    let progressed = 0;
    let ended = 0;
    panel.dragStart.subscribe(() => { started += 1; });
    panel.dragProgress.subscribe(() => { progressed += 1; });
    panel.dragEnd.subscribe(() => { ended += 1; });

    const docListeners = (): ListenerRecord[] =>
      renderer.activeListeners.filter((l: ListenerRecord) => l.target === 'document');

    panel.startDragging(new MouseEvent('mousedown', { screenX: 100, screenY: 100 }), 1, 1);
    expect(docListeners().length).toBe(5); // mouseup/touchend/touchcancel + mousemove/touchmove
    expect(renderer.activeListeners.length).toBe(9); // 5 document + 4 area lockEvents
    expect(started).toBe(1);
    expect(areaA.lockSpy).toHaveBeenCalledTimes(1);
    expect(areaB.lockSpy).toHaveBeenCalledTimes(1);

    const moveListener = docListeners().find((l: ListenerRecord) => l.eventName === 'mousemove');
    expect(moveListener).toBeDefined();
    moveListener?.callback(new MouseEvent('mousemove', { screenX: 120, screenY: 100 }));
    expect(progressed).toBe(1);

    const upListener = docListeners().find((l: ListenerRecord) => l.eventName === 'mouseup');
    expect(upListener).toBeDefined();
    upListener?.callback(new MouseEvent('mouseup'));

    expect(ended).toBe(1);
    expect(docListeners().length).toBe(0);
    expect(renderer.activeListeners.length).toBe(0);
    expect(areaA.unlockSpy).toHaveBeenCalled();
    expect(areaB.unlockSpy).toHaveBeenCalled();

    panel.ngOnDestroy();
  });

  it('still emits gutterClick when disabled gutter is clicked and released, and unbinds all listeners on ngOnDestroy if destroyed before mouseup', () => {
    const { renderer, panel } = createHostPanel();
    panel.disabled = true;
    let clicks = 0;
    panel.gutterClick.subscribe(() => { clicks += 1; });

    // Normal click on disabled gutter
    panel.startDragging(new MouseEvent('mousedown'), 1, 1);
    expect(renderer.activeListeners.length).toBe(3);
    const upListener = renderer.activeListeners.find((l: ListenerRecord) => l.eventName === 'mouseup');
    upListener?.callback(new MouseEvent('mouseup'));
    expect(clicks).toBe(1);
    expect(renderer.activeListeners.length).toBe(0);

    // Destroyed while mouse is still down on disabled gutter -> no leaked listeners, no spurious click
    panel.startDragging(new MouseEvent('mousedown'), 1, 1);
    expect(renderer.activeListeners.length).toBe(3);
    panel.ngOnDestroy();
    expect(renderer.activeListeners.length).toBe(0);
    expect(clicks).toBe(1);
  });

  it('unbinds all document listeners, unlocks areas, and completes transitionEnd stream when destroyed mid-drag', () => {
    const { renderer, panel, areaA, areaB } = createHostPanel();
    let transitionCompleted = false;
    panel.transitionEnd.subscribe({ complete: () => { transitionCompleted = true; } });

    panel.startDragging(new MouseEvent('mousedown', { screenX: 100, screenY: 100 }), 1, 1);
    expect(renderer.activeListeners.filter((l: ListenerRecord) => l.target === 'document').length).toBe(5);
    expect(renderer.activeListeners.length).toBe(9);

    panel.ngOnDestroy();

    expect(renderer.activeListeners.length).toBe(0);
    expect(areaA.unlockSpy).toHaveBeenCalled();
    expect(areaB.unlockSpy).toHaveBeenCalled();
    expect(transitionCompleted).toBe(true);
  });

  it('does not leak document listeners when areaA/areaB is missing or when startDragging is invoked twice without mouseup', () => {
    const { renderer, panel } = createHostPanel();

    // Missing areaA / areaB (invalid gutterOrder)
    panel.startDragging(new MouseEvent('mousedown'), 99, 1);
    expect(renderer.activeListeners.length).toBe(0);

    // Repeated startDragging without intervening mouseup must clear prior listeners first
    panel.startDragging(new MouseEvent('mousedown', { screenX: 100, screenY: 100 }), 1, 1);
    expect(renderer.activeListeners.filter((l: ListenerRecord) => l.target === 'document').length).toBe(5);
    expect(renderer.activeListeners.length).toBe(9);
    panel.startDragging(new MouseEvent('mousedown', { screenX: 110, screenY: 100 }), 1, 1);
    expect(renderer.activeListeners.filter((l: ListenerRecord) => l.target === 'document').length).toBe(5);
    expect(renderer.activeListeners.length).toBe(9);

    panel.ngOnDestroy();
    expect(renderer.activeListeners.length).toBe(0);
  });
});

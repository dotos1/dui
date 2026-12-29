/**
 * @fileoverview Toasts must stay above dialogs that live in the browser top layer.
 * @zh 提示条要显示在已打开的对话框之上（对话框在浏览器顶层）。
 */
import { TestBed } from '@angular/core/testing';
import { Overlay } from './overlay';
import { OverlayContainer } from './overlay-container';

/** jsdom 没有 Popover API，这里按顶层的先后顺序做一个最小替身。 */
describe('OverlayContainer top layer', () => {
  const proto = HTMLElement.prototype;
  const saved = ['showPopover', 'hidePopover', 'matches'].map((k) => [k, Object.getOwnPropertyDescriptor(proto, k)] as const);
  const savedQuery = document.querySelectorAll;
  let topLayer: Element[];

  function install(): void {
    Object.defineProperty(proto, 'showPopover', { configurable: true, value(this: HTMLElement) { topLayer.push(this); } });
    Object.defineProperty(proto, 'hidePopover', { configurable: true, value(this: HTMLElement) { topLayer = topLayer.filter((e) => e !== this); } });
    Object.defineProperty(proto, 'matches', {
      configurable: true,
      value(this: HTMLElement, sel: string) { return sel === ':popover-open' ? topLayer.includes(this) : Element.prototype.matches.call(this, sel); },
    });
    document.querySelectorAll = ((sel: string) => (sel === '[popover]:popover-open' ? topLayer : savedQuery.call(document, sel))) as typeof document.querySelectorAll;
  }

  beforeEach(() => { topLayer = []; TestBed.configureTestingModule({}); });
  afterEach(() => {
    TestBed.inject(OverlayContainer).ngOnDestroy();
    for (const [k, d] of saved) {
      if (d) { Object.defineProperty(proto, k, d); } else { Reflect.deleteProperty(proto, k); }
    }
    document.querySelectorAll = savedQuery;
    TestBed.resetTestingModule();
  });

  it('a toast shown while a dialog is open goes on top of it', () => {
    install();
    const overlay = TestBed.inject(Overlay);
    const container = TestBed.inject(OverlayContainer).getContainerElement();
    overlay.create('toast-top-right');
    const dialog = document.createElement('div');
    topLayer.push(dialog);
    overlay.create('toast-top-right');
    expect(topLayer).toEqual([dialog, container]);
    expect(container.getAttribute('popover')).toBe('manual');
  });

  it('does not re-show the container when nothing else is open', () => {
    install();
    const overlay = TestBed.inject(Overlay);
    overlay.create('toast-top-right');
    let hidden = 0;
    Object.defineProperty(proto, 'hidePopover', { configurable: true, value() { hidden++; } });
    overlay.create('toast-top-right');
    expect(hidden).toBe(0);
    expect(topLayer.length).toBe(1);
  });

  it('keeps the old behaviour without the Popover API', () => {
    const container = TestBed.inject(OverlayContainer).getContainerElement();
    expect(() => TestBed.inject(Overlay).create('toast-top-right')).not.toThrow();
    expect(container.hasAttribute('popover')).toBe(false);
  });
});

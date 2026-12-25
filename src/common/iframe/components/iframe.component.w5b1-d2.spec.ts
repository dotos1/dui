/**
 * @fileoverview Wave 5B-1 Batch D2 regression tests for `IframeComponent` (T3_ts_dui-S05-04, T3_ts_dui-S05-05).
 * @zh Wave 5B-1 Batch D2 回归测试：`IframeComponent`（重复加载资源泄漏、跨域销毁隔离与样式表加载失败处理）。
 */

import { ChangeDetectorRef, ElementRef, Renderer2, SecurityContext } from '@angular/core';
import { DomSanitizer, SafeHtml, SafeResourceUrl, SafeScript, SafeStyle, SafeUrl, SafeValue } from '@angular/platform-browser';
import elementResizeDetectorMaker from 'element-resize-detector';
import { IframeComponent } from './iframe.component';
import { IframeEvent } from '../interfaces/iframe-event';

interface ListenerRecord {
  target: EventTarget;
  eventName: string;
  unlisten: jasmine.Spy;
}

class StubRenderer extends Renderer2 {
  readonly data: { [key: string]: unknown } = {};
  readonly listeners: ListenerRecord[] = [];
  destroy(): void {}
  createElement(_name: string, _namespace?: string | null): unknown { return null; }
  createComment(_value: string): unknown { return null; }
  createText(_value: string): unknown { return null; }
  appendChild(_parent: unknown, _newChild: unknown): void {}
  insertBefore(_parent: unknown, _newChild: unknown, _refChild: unknown, _isMove?: boolean): void {}
  removeChild(_parent: unknown, _oldChild: unknown, _isHostElement?: boolean): void {}
  selectRootElement(_selectorOrNode: string | unknown, _preserveContent?: boolean): unknown { return null; }
  parentNode(_node: unknown): unknown { return null; }
  nextSibling(_node: unknown): unknown { return null; }
  setAttribute(_el: unknown, _name: string, _value: string, _namespace?: string | null): void {}
  removeAttribute(_el: unknown, _name: string, _namespace?: string | null): void {}
  addClass(_el: unknown, _name: string): void {}
  removeClass(_el: unknown, _name: string): void {}
  setStyle(_el: unknown, _style: string, _value: unknown): void {}
  removeStyle(_el: unknown, _style: string): void {}
  setProperty(_el: unknown, _name: string, _value: unknown): void {}
  setValue(_node: unknown, _value: string): void {}
  listen(target: EventTarget, eventName: string, callback: (event: Event) => boolean | void): () => void {
    const bound = (ev: Event) => {
      callback(ev);
    };
    target.addEventListener(eventName, bound);
    const unlisten = jasmine.createSpy(`unlisten-${eventName}`).and.callFake(() => {
      target.removeEventListener(eventName, bound);
    });
    this.listeners.push({ target, eventName, unlisten });
    return unlisten;
  }
}

class StubChangeDetectorRef extends ChangeDetectorRef {
  markForCheck(): void {}
  detach(): void {}
  detectChanges(): void {}
  checkNoChanges(): void {}
  reattach(): void {}
}

class StubDomSanitizer extends DomSanitizer {
  sanitize(_context: SecurityContext, value: SafeValue | string | null): string | null {
    return typeof value === 'string' ? value : null;
  }
  bypassSecurityTrustHtml(value: string): SafeHtml { return value; }
  bypassSecurityTrustStyle(value: string): SafeStyle { return value; }
  bypassSecurityTrustScript(value: string): SafeScript { return value; }
  bypassSecurityTrustUrl(value: string): SafeUrl { return value; }
  bypassSecurityTrustResourceUrl(value: string): SafeResourceUrl { return value; }
}

function createFakeFrameEnv() {
  const doc = document.implementation.createHTMLDocument('frame');
  const win = new EventTarget();
  Object.defineProperty(win, 'location', {
    configurable: true,
    value: { href: 'http://localhost/frame-page' },
  });
  Object.defineProperty(win, 'getComputedStyle', {
    configurable: true,
    value: () => ({
      getPropertyValue: () => '0px',
    }),
  });
  return { doc, win };
}

function createIframeComponent() {
  const iframeEl = document.createElement('iframe');
  const frameEnv = createFakeFrameEnv();
  Object.defineProperty(iframeEl, 'contentDocument', {
    configurable: true,
    get: () => frameEnv.doc,
  });
  Object.defineProperty(iframeEl, 'contentWindow', {
    configurable: true,
    get: () => frameEnv.win,
  });

  const renderer = new StubRenderer();
  const cdr = new StubChangeDetectorRef();
  const sanitizer = new StubDomSanitizer();
  const component = new IframeComponent(renderer, sanitizer, cdr);
  component.elementRef = new ElementRef(iframeEl);
  component.iframe = component.elementRef;
  component.source = 'http://localhost/frame-page';

  return { component, iframeEl, frameEnv, listeners: renderer.listeners };
}

describe('IframeComponent (W5B1-D2: S05-04 & S05-05)', () => {
  describe('S05-04: Cleanup of elementResizeDetector, DOM listeners, SecurityError isolation, and subjects', () => {
    it('negative: repeated load events uninstall previous elementResizeDetector and detach old listeners so click fires only once', () => {
      const { component, iframeEl, frameEnv } = createIframeComponent();
      const events: IframeEvent[] = [];
      component.iframeEvent.subscribe((e) => events.push(e));
      component.ngOnInit();
      component.ngAfterViewInit();

      // Load 1
      iframeEl.dispatchEvent(new Event('load'));
      const erd1 = component.elementResizeDetector as elementResizeDetectorMaker.Erd;
      expect(erd1).toBeDefined();
      const uninstall1 = spyOn(erd1, 'uninstall').and.callThrough();

      // Load 2 must uninstall erd1 before creating erd2
      iframeEl.dispatchEvent(new Event('load'));
      expect(uninstall1).toHaveBeenCalledTimes(1);
      const erd2 = component.elementResizeDetector as elementResizeDetectorMaker.Erd;
      expect(erd2).not.toBe(erd1);
      const uninstall2 = spyOn(erd2, 'uninstall').and.callThrough();

      // Load 3 must uninstall erd2 before creating erd3
      iframeEl.dispatchEvent(new Event('load'));
      expect(uninstall2).toHaveBeenCalledTimes(1);
      const erd3 = component.elementResizeDetector as elementResizeDetectorMaker.Erd;
      const uninstall3 = spyOn(erd3, 'uninstall').and.callThrough();

      // Single click inside iframe must emit exactly ONE iframe-click (no listener stacking!)
      events.length = 0;
      frameEnv.win.dispatchEvent(new MouseEvent('click'));
      expect(events.filter((e) => e.event === 'iframe-click').length).toBe(1);

      component.ngOnDestroy();
      expect(uninstall3).toHaveBeenCalledTimes(1);
    });

    it('negative: SecurityError from a listener during ngOnDestroy does not abort remaining cleanup, and autoResize=false still uninstalls detector', () => {
      const { component, iframeEl, listeners } = createIframeComponent();
      component.ngOnInit();
      component.ngAfterViewInit();
      iframeEl.dispatchEvent(new Event('load'));

      const erd = component.elementResizeDetector as elementResizeDetectorMaker.Erd;
      const uninstallSpy = spyOn(erd, 'uninstall').and.callThrough();

      // Simulate first listener throwing SecurityError (cross-origin navigated frame)
      listeners[0].unlisten.and.callFake(() => {
        throw new DOMException('Blocked cross-origin frame', 'SecurityError');
      });
      // Flip autoResize to false at runtime before destroy
      component.autoResize = false;

      expect(() => component.ngOnDestroy()).not.toThrow();
      // Subsequent listeners were still invoked despite first throwing
      expect(listeners[1].unlisten).toHaveBeenCalledTimes(1);
      expect(listeners[2].unlisten).toHaveBeenCalledTimes(1);
      // Resize detector was still uninstalled even though autoResize became false
      expect(uninstallSpy).toHaveBeenCalledTimes(1);
      // Subjects completed
      expect(component.$iframeClick.isStopped).toBe(true);
      expect(component.$iframeKeyUp.isStopped).toBe(true);
      expect(component.$iframeUnload.isStopped).toBe(true);
    });
  });

  describe('S05-05: Stylesheet load errors and reload cancellation', () => {
    it('negative: failed stylesheet triggers error handler, clears $loading to null, and emits iframe-loaded-with-errors instead of hanging', () => {
      const { component, iframeEl, frameEnv } = createIframeComponent();
      component.styleUrls = ['/ok.css', '/missing-404.css'];
      const events: IframeEvent[] = [];
      component.iframeEvent.subscribe((e) => events.push(e));
      component.ngOnInit();
      component.ngAfterViewInit();

      iframeEl.dispatchEvent(new Event('load'));
      expect(component.$loading.getValue()).toBe(true);

      const links = Array.from(frameEnv.doc.head.querySelectorAll('link'));
      expect(links.length).toBe(2);
      links[0].dispatchEvent(new Event('load'));
      links[1].dispatchEvent(new Event('error'));

      // $loading must NOT remain true (which would permanently cover the iframe)
      expect(component.$loading.getValue()).toBeNull();
      expect(events.map((e) => e.event)).toContain('iframe-loaded-with-errors');
      expect(events.map((e) => e.event)).not.toContain('iframe-all-stylesheets-loaded');

      component.ngOnDestroy();
    });

    it('negative: reloading cancels previous pending stylesheet forkJoin so stale link load does not corrupt new page $loading', () => {
      const { component, iframeEl, frameEnv } = createIframeComponent();
      component.styleUrls = ['/slow.css'];
      component.ngOnInit();
      component.ngAfterViewInit();

      // First load creates slowLink1
      iframeEl.dispatchEvent(new Event('load'));
      const firstLinks = Array.from(frameEnv.doc.head.querySelectorAll('link'));
      expect(firstLinks.length).toBe(1);
      expect(component.$loading.getValue()).toBe(true);

      // Second load starts before slowLink1 finishes
      iframeEl.dispatchEvent(new Event('load'));
      const allLinks = Array.from(frameEnv.doc.head.querySelectorAll('link'));
      expect(allLinks.length).toBe(2);

      // Firing load on stale first link must NOT flip $loading to false
      allLinks[0].dispatchEvent(new Event('load'));
      expect(component.$loading.getValue()).toBe(true);

      // Firing load on current link finishes loading cleanly
      allLinks[1].dispatchEvent(new Event('load'));
      expect(component.$loading.getValue()).toBe(false);

      component.ngOnDestroy();
    });

    it('positive: all stylesheets loading succeeds and emits iframe-all-stylesheets-loaded & iframe-loaded with $loading=false', () => {
      const { component, iframeEl, frameEnv } = createIframeComponent();
      component.styleUrls = ['/a.css', '/b.css'];
      const events: IframeEvent[] = [];
      component.iframeEvent.subscribe((e) => events.push(e));
      component.ngOnInit();
      component.ngAfterViewInit();

      iframeEl.dispatchEvent(new Event('load'));
      const links = Array.from(frameEnv.doc.head.querySelectorAll('link'));
      links[0].dispatchEvent(new Event('load'));
      links[1].dispatchEvent(new Event('load'));

      expect(component.$loading.getValue()).toBe(false);
      expect(events.map((e) => e.event)).toContain('iframe-all-stylesheets-loaded');
      expect(events.map((e) => e.event)).toContain('iframe-loaded');

      component.ngOnDestroy();
    });
  });
});

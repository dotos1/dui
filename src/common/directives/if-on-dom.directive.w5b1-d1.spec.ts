/**
 * @fileoverview Regression tests for DuiIfOnDomDirective timer cancellation and destroy/detach race guards (T3_ts_dui-S03-05).
 * @zh DuiIfOnDomDirective 延迟定时器取消与销毁/移出竞态防护回归测试（T3_ts_dui-S03-05）。
 */

import { ElementRef, TemplateRef, ViewContainerRef } from '@angular/core';
import { fakeAsync, tick } from '@angular/core/testing';
import { DuiIfOnDomDirective } from './if-on-dom.directive';

describe('DuiIfOnDomDirective (T3_ts_dui-S03-05)', () => {
  let hostEl: HTMLDivElement;
  let templateRef: TemplateRef<unknown>;
  let createEmbeddedView: jasmine.Spy;
  let clear: jasmine.Spy;
  let directive: DuiIfOnDomDirective;

  beforeEach(() => {
    hostEl = document.createElement('div');
    templateRef = {} as TemplateRef<unknown>;
    createEmbeddedView = jasmine.createSpy('createEmbeddedView');
    clear = jasmine.createSpy('clear');
    const viewContainerRef: ViewContainerRef = Object.assign(
      Object.create(ViewContainerRef.prototype),
      { createEmbeddedView, clear },
    );
    directive = new DuiIfOnDomDirective(new ElementRef(hostEl), templateRef, viewContainerRef);
  });

  afterEach(() => {
    if (hostEl.parentNode) {
      hostEl.parentNode.removeChild(hostEl);
    }
  });

  it('creates embedded view once after 300ms when host stays attached to document.body and clears on detach', fakeAsync(() => {
    document.body.appendChild(hostEl);
    directive.ngAfterContentChecked();
    expect(directive.isCreated).toBe(true);
    expect(createEmbeddedView).not.toHaveBeenCalled();

    tick(300);
    expect(createEmbeddedView).toHaveBeenCalledTimes(1);
    expect(createEmbeddedView).toHaveBeenCalledWith(templateRef);

    document.body.removeChild(hostEl);
    directive.ngAfterContentChecked();
    expect(clear).toHaveBeenCalledTimes(1);
    expect(directive.isCreated).toBe(false);
  }));

  it('cancels pending timer on ngOnDestroy within 300ms so no orphaned view is created', fakeAsync(() => {
    document.body.appendChild(hostEl);
    directive.ngAfterContentChecked();

    tick(150);
    directive.ngOnDestroy();

    tick(300);
    expect(createEmbeddedView).not.toHaveBeenCalled();
  }));

  it('cancels pending timer when detached within 300ms and does not create duplicate views on rapid detach/re-attach', fakeAsync(() => {
    document.body.appendChild(hostEl);
    directive.ngAfterContentChecked();

    // Detach at 100ms
    tick(100);
    document.body.removeChild(hostEl);
    directive.ngAfterContentChecked();
    expect(directive.isCreated).toBe(false);

    // Re-attach at 150ms
    tick(50);
    document.body.appendChild(hostEl);
    directive.ngAfterContentChecked();

    // At 300ms total, first timer must NOT have fired
    tick(150);
    expect(createEmbeddedView).not.toHaveBeenCalled();

    // At 450ms total (300ms after second attach), exactly ONE embedded view is created
    tick(150);
    expect(createEmbeddedView).toHaveBeenCalledTimes(1);
  }));

  it('skips view creation and resets isCreated if detached before timer fires without an intervening content check', fakeAsync(() => {
    document.body.appendChild(hostEl);
    directive.ngAfterContentChecked();

    // Detached without triggering ngAfterContentChecked
    document.body.removeChild(hostEl);
    tick(300);

    expect(createEmbeddedView).not.toHaveBeenCalled();
    expect(directive.isCreated).toBe(false);

    // Subsequent re-attach can still create the view cleanly
    document.body.appendChild(hostEl);
    directive.ngAfterContentChecked();
    tick(300);
    expect(createEmbeddedView).toHaveBeenCalledTimes(1);
  }));
});

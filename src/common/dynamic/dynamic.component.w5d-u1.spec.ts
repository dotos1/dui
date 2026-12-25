/**
 * @fileoverview Regression tests for DynamicExtensionComponent keep-mode detach and config.rendered reuse (T3_ts_dui-S04-05).
 * @zh DynamicExtensionComponent keep 保活模式 detach 与 config.rendered 复用防崩溃回归测试（T3_ts_dui-S04-05）。
 */

import { ChangeDetectionStrategy, Component, ComponentRef, OnDestroy, SimpleChange, ViewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Dui } from '@dotos1/dui/core';
import { DynamicExtensionComponent } from './dynamic.component';

@Component({
  selector: 'test-w5d-dynamic-child',
  template: `<span class="child-label">{{ label }}</span>`,
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Default,
})
class TestDynamicChildComponent implements OnDestroy {
  public config: Record<string, unknown> = {};
  public label = 'init';
  public destroyedCount = 0;

  public init(cfg: Record<string, unknown>): void {
    this.config = cfg;
    if (typeof cfg['label'] === 'string') {
      this.label = cfg['label'];
    }
  }

  public ngOnDestroy(): void {
    this.destroyedCount += 1;
  }
}

@Component({
  template: `<dui-dynamic-component [keep]="keep" [config]="config"></dui-dynamic-component>`,
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Default,
})
class DynamicHostComponent {
  @ViewChild(DynamicExtensionComponent) dynamicComp!: DynamicExtensionComponent;
  keep = false;
  config: Record<string, unknown> | null = null;
}

describe('DynamicExtensionComponent keep detach and rendered reuse (T3_ts_dui-S04-05)', () => {
  const XTYPE = 'w5d-u1-test-dynamic-child';

  beforeEach(async () => {
    spyOn(Dui, 'getComponentFactory').and.callFake((selector: string) =>
      selector === XTYPE
        ? {
            selector: XTYPE,
            componentType: TestDynamicChildComponent,
            inputs: [],
            outputs: [],
          }
        : undefined,
    );
    await TestBed.configureTestingModule({
      declarations: [DynamicExtensionComponent, TestDynamicChildComponent, DynamicHostComponent],
    }).compileComponents();
  });

  it('destroys dynamic component and its hostView on host destroy when keep=false', () => {
    const fixture = TestBed.createComponent(DynamicHostComponent);
    fixture.componentInstance.keep = false;
    fixture.componentInstance.config = { xtype: XTYPE, id: 'd1', label: 'ephemeral' };
    fixture.detectChanges();

    const ref = fixture.componentInstance.dynamicComp.componentRef as ComponentRef<TestDynamicChildComponent>;
    expect(ref).toBeDefined();
    expect(ref.instance.label).toBe('ephemeral');
    expect(ref.hostView.destroyed).toBe(false);

    fixture.destroy();
    expect(ref.hostView.destroyed).toBe(true);
    expect(ref.instance.destroyedCount).toBe(1);
  });

  it('detaches hostView on destroy when keep=true so the preserved ComponentRef can be re-inserted safely', () => {
    const fixtureA = TestBed.createComponent(DynamicHostComponent);
    fixtureA.componentInstance.keep = true;
    fixtureA.componentInstance.config = { xtype: XTYPE, id: 'kept-1', label: 'cached-view' };
    fixtureA.detectChanges();

    const preservedRef = fixtureA.componentInstance.dynamicComp.componentRef as ComponentRef<TestDynamicChildComponent>;
    expect(preservedRef.hostView.destroyed).toBe(false);

    // Destroying host A with keep=true must detach instead of destroying preservedRef.hostView
    fixtureA.destroy();
    expect(preservedRef.hostView.destroyed).toBe(false);
    expect(preservedRef.instance.destroyedCount).toBe(0);

    // Re-mounting preservedRef into host B via config.rendered must succeed without throwing
    const fixtureB = TestBed.createComponent(DynamicHostComponent);
    fixtureB.componentInstance.keep = true;
    fixtureB.componentInstance.config = { rendered: true, id: 'kept-1', reference: preservedRef };
    expect(() => fixtureB.detectChanges()).not.toThrow();
    expect(fixtureB.nativeElement.textContent).toContain('cached-view');

    // Passing a new config object pointing to the SAME already-mounted reference must NOT clear/destroy and crash
    fixtureB.componentInstance.config = { rendered: true, id: 'kept-1', reference: preservedRef };
    expect(() => fixtureB.detectChanges()).not.toThrow();
    expect(preservedRef.hostView.destroyed).toBe(false);
    expect(fixtureB.nativeElement.textContent).toContain('cached-view');

    // Clean up preservedRef explicitly after host B detaches it
    fixtureB.destroy();
    expect(preservedRef.hostView.destroyed).toBe(false);
    preservedRef.destroy();
    expect(preservedRef.hostView.destroyed).toBe(true);
  });

  it('detaches old view instead of destroying it when switching rendered reference in keep=true mode', () => {
    const fixture1 = TestBed.createComponent(DynamicHostComponent);
    fixture1.componentInstance.keep = true;
    fixture1.componentInstance.config = { xtype: XTYPE, id: 'c1', label: 'first' };
    fixture1.detectChanges();
    const ref1 = fixture1.componentInstance.dynamicComp.componentRef as ComponentRef<TestDynamicChildComponent>;
    fixture1.destroy();

    const fixture2 = TestBed.createComponent(DynamicHostComponent);
    fixture2.componentInstance.keep = true;
    fixture2.componentInstance.config = { xtype: XTYPE, id: 'c2', label: 'second' };
    fixture2.detectChanges();
    const ref2 = fixture2.componentInstance.dynamicComp.componentRef as ComponentRef<TestDynamicChildComponent>;
    fixture2.destroy();

    const host = TestBed.createComponent(DynamicHostComponent);
    host.componentInstance.keep = true;
    host.componentInstance.config = { rendered: true, id: 'c1', reference: ref1 };
    host.detectChanges();
    expect(host.nativeElement.textContent).toContain('first');

    // Switch to ref2: ref1 must be detached (NOT destroyed)
    const prevConfig = host.componentInstance.config;
    const nextConfig = { rendered: true, id: 'c2', reference: ref2 };
    host.componentInstance.config = nextConfig;
    host.componentInstance.dynamicComp.ngOnChanges({
      config: new SimpleChange(prevConfig, nextConfig, false),
    });
    host.detectChanges();

    expect(ref1.hostView.destroyed).toBe(false);
    expect(ref2.hostView.destroyed).toBe(false);
    expect(host.nativeElement.textContent).toContain('second');

    host.destroy();
    ref1.destroy();
    ref2.destroy();
  });
});

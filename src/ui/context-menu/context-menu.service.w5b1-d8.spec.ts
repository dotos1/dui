/**
 * @fileoverview Regression tests for ContextMenuService overlay lifecycle (Wave 5B-1 Batch D8: T3_ts_dui-S18-06).
 * @zh ContextMenuService 浮层生命周期回归单测（Wave 5B-1 Batch D8: T3_ts_dui-S18-06）。
 */

import { Directionality } from '@angular/cdk/bidi';
import { Overlay, OverlayRef } from '@angular/cdk/overlay';
import { Injector } from '@angular/core';
import { Subject } from 'rxjs';
import { ContextMenuComponent } from './context-menu.component';
import { ContextMenuService } from './context-menu.service';
import { ContextmenuOverlayConfig } from './interfaces';

interface FakeOverlayRecord {
  overlayRef: OverlayRef;
  disposed: boolean;
  detachments$: Subject<void>;
  backdropClick$: Subject<MouseEvent>;
  componentInstance: Partial<ContextMenuComponent>;
}

function createFakeOverlayHarness(options?: { failAttach?: boolean }) {
  const created: FakeOverlayRecord[] = [];
  const positionStrategy = {
    withFlexibleDimensions: () => positionStrategy,
    withViewportMargin: () => positionStrategy,
    withLockedPosition: () => positionStrategy,
    withPositions: () => positionStrategy,
  };

  const overlay: Overlay = Object.create(Overlay.prototype);
  Object.defineProperties(overlay, {
    position: {
      value: () => ({
        flexibleConnectedTo: () => positionStrategy,
      }),
      configurable: true,
    },
    scrollStrategies: {
      value: {
        close: () => ({}),
      },
      configurable: true,
    },
    create: {
      value: () => {
        const detachments$ = new Subject<void>();
        const backdropClick$ = new Subject<MouseEvent>();
        const componentInstance: Partial<ContextMenuComponent> = { children: [] };
        const overlayRef: OverlayRef = Object.create(OverlayRef.prototype);
        const record: FakeOverlayRecord = {
          overlayRef,
          disposed: false,
          detachments$,
          backdropClick$,
          componentInstance,
        };
        Object.defineProperties(overlayRef, {
          attach: {
            value: () => {
              if (options?.failAttach) {
                throw new Error('attach failed');
              }
              return { instance: componentInstance };
            },
            configurable: true,
          },
          dispose: {
            value: () => {
              if (!record.disposed) {
                record.disposed = true;
                detachments$.next();
                detachments$.complete();
              }
            },
            configurable: true,
          },
          detachments: {
            value: () => detachments$.asObservable(),
            configurable: true,
          },
          backdropClick: {
            value: () => backdropClick$.asObservable(),
            configurable: true,
          },
        });
        created.push(record);
        return overlayRef;
      },
      configurable: true,
    },
  });

  const injector = Injector.create({ providers: [] });
  const direction: Directionality = Object.create(Directionality.prototype);
  Object.defineProperties(direction, {
    value: { value: 'ltr', configurable: true },
    change: { value: new Subject<'ltr' | 'rtl'>(), configurable: true },
  });
  const service = new ContextMenuService(injector, overlay, direction);

  return { service, created };
}

function makeMouseEvent(x: number, y: number): MouseEvent {
  const ev = new MouseEvent('contextmenu', { clientX: x, clientY: y });
  Object.defineProperties(ev, {
    x: { value: x, configurable: true },
    y: { value: y, configurable: true },
  });
  return ev;
}

function makeConfig(overrides: Partial<ContextmenuOverlayConfig> = {}): ContextmenuOverlayConfig {
  return {
    source: makeMouseEvent(100, 200),
    children: [{ id: 'item-1', title: 'Copy' }],
    hasBackdrop: false,
    ...overrides,
  };
}

describe('ContextMenuService (W5B1-D8: T3_ts_dui-S18-06)', () => {
  it('negative: repeated open() calls dispose previous overlays so at most one overlay stays active', () => {
    const { service, created } = createFakeOverlayHarness();

    for (let i = 0; i < 5; i++) {
      service.open(makeConfig({ source: makeMouseEvent(10 * i, 20 * i) }));
    }

    expect(created.length).toBe(5);
    expect(created.slice(0, 4).every((r) => r.disposed)).toBe(true);
    expect(created[4].disposed).toBe(false);

    service.ngOnDestroy();
    expect(created[4].disposed).toBe(true);
  });

  it('negative: disposes newly created overlay if attaching the menu component throws', () => {
    const { service, created } = createFakeOverlayHarness({ failAttach: true });

    expect(() => service.open(makeConfig())).toThrow('attach failed');
    expect(created.length).toBe(1);
    expect(created[0].disposed).toBe(true);
  });

  it('positive: explicit close(), backdrop click, and stale ref close behave cleanly', () => {
    const { service, created } = createFakeOverlayHarness();

    const ref1 = service.open(makeConfig({ hasBackdrop: true }));
    expect(created[0].disposed).toBe(false);

    // Backdrop click closes active overlay
    created[0].backdropClick$.next(new MouseEvent('click'));
    expect(created[0].disposed).toBe(true);

    // Opening a second menu after first closed works cleanly
    const ref2 = service.open(makeConfig({ children: [{ id: 'item-2', title: 'Paste' }] }));
    expect(created[1].disposed).toBe(false);
    expect(created[1].componentInstance.children).toEqual([{ id: 'item-2', title: 'Paste' }]);

    // Calling close on already-closed ref1 does not close ref2
    ref1.close();
    expect(created[1].disposed).toBe(false);

    // Closing ref2 disposes it
    ref2.close();
    expect(created[1].disposed).toBe(true);
  });
});

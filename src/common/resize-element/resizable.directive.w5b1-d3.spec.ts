/**
 * @fileoverview Regression tests for ResizableDirective first-frame drag delta calculation (W5B1-D3 / T3_ts_dui-S07-03).
 * @zh ResizableDirective 首帧拖拽位移增量回归测试（W5B1-D3 / T3_ts_dui-S07-03）。
 */

import { ElementRef, NgZone, Renderer2 } from '@angular/core';
import { fakeAsync, tick } from '@angular/core/testing';
import { ResizeEvent } from './interfaces/resize-event.interface';
import { ResizableDirective } from './resizable.directive';

describe('ResizableDirective (W5B1-D3 / T3_ts_dui-S07-03)', () => {
  function setup(snapGrid?: { right?: number; bottom?: number }) {
    const el = document.createElement('div');
    document.body.appendChild(el);
    spyOn(el, 'getBoundingClientRect').and.returnValue({
      top: 100,
      bottom: 200,
      left: 200,
      right: 400,
      width: 200,
      height: 100,
      x: 200,
      y: 100,
      toJSON: () => ({})
    } as DOMRect);

    const renderer = jasmine.createSpyObj<Renderer2>('Renderer2', ['listen', 'setStyle', 'addClass', 'removeClass']);
    renderer.listen.and.returnValue(() => undefined);

    const zone = new NgZone({ enableLongStackTrace: false });

    const directive = new ResizableDirective('browser', renderer, new ElementRef(el), zone);
    directive.mouseMoveThrottleMS = 0;
    if (snapGrid) {
      directive.resizeSnapGrid = snapGrid;
    }

    const resizingEvents: ResizeEvent[] = [];
    const endEvents: ResizeEvent[] = [];
    directive.resizing.subscribe((ev: ResizeEvent) => resizingEvents.push(ev));
    directive.resizeEnd.subscribe((ev: ResizeEvent) => endEvents.push(ev));
    directive.ngOnInit();

    return { directive, el, resizingEvents, endEvents };
  }

  it('uses relative delta instead of absolute viewport coordinates on the first mousemove frame', () => {
    const { directive, el, resizingEvents, endEvents } = setup();
    try {
      const dummyEvent = new MouseEvent('mousemove');
      directive.mousedown.next({ clientX: 500, clientY: 300, edges: { right: true, bottom: true } });

      // First move: +10px right, +5px bottom (previously jumped by +510px and +305px!)
      directive.mousemove.next({ clientX: 510, clientY: 305, event: dummyEvent });

      expect(resizingEvents.length).toBe(1);
      expect(resizingEvents[0].edges.right).toBe(10);
      expect(resizingEvents[0].edges.bottom).toBe(5);
      expect(resizingEvents[0].rectangle.width).toBe(210);
      expect(resizingEvents[0].rectangle.height).toBe(105);

      // Releasing immediately after first frame commits the accurate size
      directive.mouseup.next({ clientX: 510, clientY: 305 });
      expect(endEvents.length).toBe(1);
      expect(endEvents[0].rectangle.width).toBe(210);
      expect(endEvents[0].rectangle.height).toBe(105);
    } finally {
      directive.ngOnDestroy();
      el.remove();
    }
  });

  it('tracks subsequent frames smoothly and respects resizeSnapGrid', fakeAsync(() => {
    const { directive, el, resizingEvents } = setup({ right: 10 });
    try {
      const dummyEvent = new MouseEvent('mousemove');
      directive.mousedown.next({ clientX: 500, clientY: 300, edges: { right: true } });

      // First move (+6 -> snapped to +10)
      directive.mousemove.next({ clientX: 506, clientY: 300, event: dummyEvent });
      tick(10);
      // Same snap cell (+8 -> ceil(8/10)=1 === ceil(6/10)=1 -> filtered)
      directive.mousemove.next({ clientX: 508, clientY: 300, event: dummyEvent });
      tick(10);
      // Next snap cell (+16 -> snapped to +20)
      directive.mousemove.next({ clientX: 516, clientY: 300, event: dummyEvent });
      tick(10);

      expect(resizingEvents.length).toBe(2);
      expect(resizingEvents[0].rectangle.width).toBe(210);
      expect(resizingEvents[1].rectangle.width).toBe(220);

      directive.mouseup.next({ clientX: 516, clientY: 300 });
    } finally {
      directive.ngOnDestroy();
      el.remove();
    }
  }));
});

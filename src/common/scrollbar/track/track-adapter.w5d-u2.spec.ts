/**
 * @fileoverview Regression tests for TrackAdapter pointerEvents lifecycle cleanup on pointerup/pointercancel/disableInteraction/destroy (W5D-U2 / T3_ts_dui-S07-12).
 * @zh TrackAdapter 在 pointerup/pointercancel/禁用交互/销毁时可靠清理 pointerMove 订阅与 document.onselectstart 的回归测试（W5D-U2 / T3_ts_dui-S07-12）。
 */

import { Component, Directive, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Observable, Subject, of } from 'rxjs';
import { TrackAdapter } from './track-adapter';
import { NG_SCROLLBAR } from '../utils/scrollbar-base';
import { SCROLLBAR_CONTROL } from '../scrollbar/scrollbar-adapter';

@Directive({
  selector: '[testTrackAdapter]',
  standalone: true
})
class TestTrackDirective extends TrackAdapter {
  readonly scrollCalls: number[] = [];
  nextScrollStream: () => Observable<void> = () => of(undefined);

  protected get contentSize(): number {
    return 1000;
  }

  protected getCurrPosition(): number {
    return 0;
  }

  protected getScrollDirection(position: number): 'forward' | 'backward' {
    return position >= 50 ? 'forward' : 'backward';
  }

  protected scrollTo(position: number): Observable<void> {
    this.scrollCalls.push(position);
    return this.nextScrollStream();
  }

  protected getScrollForwardStep(): number {
    return 100;
  }

  protected getScrollBackwardStep(): number {
    return 0;
  }
}

@Component({
  standalone: true,
  imports: [TestTrackDirective],
  template: `<div testTrackAdapter></div>`
})
class TrackTestHostComponent {}

function dispatchOffsetPointerEvent(target: EventTarget, type: string, offsetY: number): Event {
  const ev = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(ev, 'offsetY', { value: offsetY, configurable: true });
  target.dispatchEvent(ev);
  return ev;
}

describe('TrackAdapter (W5D-U2 / T3_ts_dui-S07-12)', () => {
  function setup(asyncScroll = false) {
    const scrollDone$ = new Subject<void>();
    const disableInteraction = signal(false);
    const viewportDimension = signal({ width: 200, height: 200 });
    const contentDimension = signal({ width: 200, height: 1000 });
    const trackSize = signal(200);

    const controlMock = {
      axis: 'y' as const,
      sizeProperty: 'clientHeight' as const,
      rectOffsetProperty: 'top' as const,
      offsetProperty: 'offsetY' as const,
      viewportScrollMax: 800,
      trackSize
    };

    const cmpMock = {
      disableInteraction,
      viewportDimension,
      contentDimension,
      viewport: { clientHeight: 200 }
    };

    TestBed.configureTestingModule({
      imports: [TrackTestHostComponent],
      providers: [
        { provide: NG_SCROLLBAR, useValue: cmpMock },
        { provide: SCROLLBAR_CONTROL, useValue: controlMock }
      ]
    });

    const fixture = TestBed.createComponent(TrackTestHostComponent);
    fixture.detectChanges();
    const trackEl = fixture.nativeElement.querySelector('div') as HTMLDivElement;
    const directive = fixture.debugElement.children[0].injector.get(TestTrackDirective);
    if (asyncScroll) {
      directive.nextScrollStream = () => scrollDone$.asObservable();
    }
    return { fixture, trackEl, directive, disableInteraction, scrollDone$ };
  }

  afterEach(() => {
    document.onselectstart = null;
    TestBed.resetTestingModule();
  });

  it('tracks pointermove during active drag and restores document.onselectstart on normal pointerup', () => {
    const { fixture, trackEl, directive } = setup(true);
    let activeMoveListeners = 0;
    const origAdd = trackEl.addEventListener.bind(trackEl);
    const origRemove = trackEl.removeEventListener.bind(trackEl);
    spyOn(trackEl, 'addEventListener').and.callFake(
      (type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions) => {
        if (type === 'pointermove') {
          activeMoveListeners += 1;
        }
        origAdd(type, listener, options);
      }
    );
    spyOn(trackEl, 'removeEventListener').and.callFake(
      (type: string, listener: EventListenerOrEventListenerObject, options?: boolean | EventListenerOptions) => {
        if (type === 'pointermove') {
          activeMoveListeners -= 1;
        }
        origRemove(type, listener, options);
      }
    );

    try {
      dispatchOffsetPointerEvent(trackEl, 'pointerdown', 80);
      expect(directive.scrollCalls).toEqual([100]);
      expect(typeof document.onselectstart).toBe('function');
      expect(activeMoveListeners).toBe(1);

      dispatchOffsetPointerEvent(trackEl, 'pointermove', 120);
      expect(Reflect.get(directive, 'currMousePosition')).toBe(120);

      document.dispatchEvent(new Event('pointerup'));
      expect(activeMoveListeners).toBe(0);
      expect(document.onselectstart).toBeNull();
    } finally {
      fixture.destroy();
    }
  });

  it('unsubscribes pointermove and restores document.onselectstart on pointercancel', () => {
    const { fixture, trackEl } = setup(true);
    let activeMoveListeners = 0;
    const origAdd = trackEl.addEventListener.bind(trackEl);
    const origRemove = trackEl.removeEventListener.bind(trackEl);
    spyOn(trackEl, 'addEventListener').and.callFake(
      (type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions) => {
        if (type === 'pointermove') {
          activeMoveListeners += 1;
        }
        origAdd(type, listener, options);
      }
    );
    spyOn(trackEl, 'removeEventListener').and.callFake(
      (type: string, listener: EventListenerOrEventListenerObject, options?: boolean | EventListenerOptions) => {
        if (type === 'pointermove') {
          activeMoveListeners -= 1;
        }
        origRemove(type, listener, options);
      }
    );

    try {
      dispatchOffsetPointerEvent(trackEl, 'pointerdown', 80);
      expect(activeMoveListeners).toBe(1);
      expect(typeof document.onselectstart).toBe('function');

      document.dispatchEvent(new Event('pointercancel'));
      expect(activeMoveListeners).toBe(0);
      expect(document.onselectstart).toBeNull();
    } finally {
      fixture.destroy();
    }
  });

  it('unsubscribes pointermove and restores document.onselectstart when destroyed or disableInteraction toggles mid-drag', () => {
    const { fixture, trackEl, disableInteraction } = setup(true);
    let activeMoveListeners = 0;
    const origAdd = trackEl.addEventListener.bind(trackEl);
    const origRemove = trackEl.removeEventListener.bind(trackEl);
    spyOn(trackEl, 'addEventListener').and.callFake(
      (type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions) => {
        if (type === 'pointermove') {
          activeMoveListeners += 1;
        }
        origAdd(type, listener, options);
      }
    );
    spyOn(trackEl, 'removeEventListener').and.callFake(
      (type: string, listener: EventListenerOrEventListenerObject, options?: boolean | EventListenerOptions) => {
        if (type === 'pointermove') {
          activeMoveListeners -= 1;
        }
        origRemove(type, listener, options);
      }
    );

    // Case 1: disableInteraction toggled mid-drag without pointerup
    dispatchOffsetPointerEvent(trackEl, 'pointerdown', 80);
    expect(activeMoveListeners).toBe(1);
    expect(typeof document.onselectstart).toBe('function');

    disableInteraction.set(true);
    fixture.detectChanges();
    expect(activeMoveListeners).toBe(0);
    expect(document.onselectstart).toBeNull();

    // Case 2: re-enable interaction, start drag, then destroy fixture mid-drag
    disableInteraction.set(false);
    fixture.detectChanges();
    dispatchOffsetPointerEvent(trackEl, 'pointerdown', 80);
    expect(activeMoveListeners).toBe(1);
    expect(typeof document.onselectstart).toBe('function');

    fixture.destroy();
    expect(activeMoveListeners).toBe(0);
    expect(document.onselectstart).toBeNull();
  });
});

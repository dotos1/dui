/**
 * @fileoverview Regression tests for ScrollbarButton document.onselectstart cleanup on pointerleave/pointercancel/boundary/destroy (W5B1-D3 / T3_ts_dui-S07-05).
 * @zh ScrollbarButton 在 pointerleave/pointercancel/滚到底部/销毁时可靠恢复 document.onselectstart 的回归测试（W5B1-D3 / T3_ts_dui-S07-05）。
 */

import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import { ScrollbarButton } from './scrollbar-button.component';
import { NG_SCROLLBAR } from '../utils/scrollbar-base';
import { SCROLLBAR_CONTROL } from '../scrollbar/scrollbar-adapter';

@Component({
  standalone: true,
  imports: [ScrollbarButton],
  template: `<button [scrollbarButton]="'bottom'" [scrollDirection]="'forward'"></button>`
})
class TestHostComponent {}

describe('ScrollbarButton (W5B1-D3 / T3_ts_dui-S07-05)', () => {
  function setup(initialOffset: number, scrollMax: number, asyncScroll = false) {
    const scrollDone$ = new Subject<void>();
    const controlMock = {
      axis: 'y' as const,
      viewportScrollOffset: initialOffset,
      viewportScrollMax: scrollMax,
      scrollTo: jasmine.createSpy('scrollTo').and.callFake(() => (asyncScroll ? scrollDone$.asObservable() : of(undefined))),
      instantScrollTo: jasmine.createSpy('instantScrollTo')
    };
    const cmpMock = {
      direction: signal<'ltr' | 'rtl'>('ltr'),
      disableInteraction: signal(false)
    };

    TestBed.configureTestingModule({
      imports: [TestHostComponent],
      providers: [
        { provide: NG_SCROLLBAR, useValue: cmpMock },
        { provide: SCROLLBAR_CONTROL, useValue: controlMock }
      ]
    });

    const fixture = TestBed.createComponent(TestHostComponent);
    fixture.detectChanges();
    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    return { fixture, button, controlMock, scrollDone$ };
  }

  afterEach(() => {
    document.onselectstart = null;
    TestBed.resetTestingModule();
  });

  it('restores document.onselectstart when pointerleave occurs before pointerup', () => {
    const { fixture, button } = setup(0, 200, true);
    try {
      button.dispatchEvent(new Event('pointerdown', { bubbles: true, cancelable: true }));
      expect(typeof document.onselectstart).toBe('function');

      button.dispatchEvent(new Event('pointerleave'));
      expect(document.onselectstart).toBeNull();
    } finally {
      fixture.destroy();
    }
  });

  it('restores document.onselectstart when pointercancel occurs or component is destroyed', () => {
    const { fixture, button } = setup(0, 200, true);
    button.dispatchEvent(new Event('pointerdown', { bubbles: true, cancelable: true }));
    expect(typeof document.onselectstart).toBe('function');

    document.dispatchEvent(new Event('pointercancel'));
    expect(document.onselectstart).toBeNull();

    button.dispatchEvent(new Event('pointerdown', { bubbles: true, cancelable: true }));
    expect(typeof document.onselectstart).toBe('function');

    fixture.destroy();
    expect(document.onselectstart).toBeNull();
  });

  it('restores document.onselectstart when scroll reaches boundary and completes early without pointerup', (done) => {
    // Already at scroll boundary (offset === max), so canScroll returns false immediately after delay
    const { fixture, button } = setup(200, 200, false);
    button.dispatchEvent(new Event('pointerdown', { bubbles: true, cancelable: true }));
    expect(typeof document.onselectstart).toBe('function');

    setTimeout(() => {
      expect(document.onselectstart).toBeNull();
      fixture.destroy();
      done();
    }, 200);
  });

  it('suppresses text selection during active pointerdown and restores on normal pointerup', () => {
    const { fixture, button, controlMock } = setup(0, 200, true);
    try {
      button.dispatchEvent(new Event('pointerdown', { bubbles: true, cancelable: true }));
      expect(controlMock.scrollTo).toHaveBeenCalledWith(50, 100);
      expect(typeof document.onselectstart).toBe('function');
      expect((document.onselectstart as () => boolean)()).toBe(false);

      document.dispatchEvent(new Event('pointerup'));
      expect(document.onselectstart).toBeNull();
    } finally {
      fixture.destroy();
    }
  });
});

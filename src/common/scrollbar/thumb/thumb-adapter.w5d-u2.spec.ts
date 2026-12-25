/**
 * @fileoverview Regression tests for ThumbAdapter ScrollTimeline polyfill animation cleanup on destroy and signal change (W5D-U2 / T3_ts_dui-S07-13).
 * @zh ThumbAdapter 在销毁与 polyfill 信号变更时取消 ScrollTimeline polyfill 动画的回归测试（W5D-U2 / T3_ts_dui-S07-13）。
 */

import { Component, Directive, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ThumbAdapter } from './thumb-adapter';
import { TrackAdapter } from '../track/track-adapter';
import { ScrollbarManager } from '../utils/scrollbar-manager';
import { NG_SCROLLBAR } from '../utils/scrollbar-base';
import { SCROLLBAR_CONTROL } from '../scrollbar/scrollbar-adapter';
import { ScrollTimelineFunc } from '../utils/common';

@Directive({
  selector: '[testThumbAdapter]',
  standalone: true
})
class TestThumbDirective extends ThumbAdapter {}

@Component({
  standalone: true,
  imports: [TestThumbDirective],
  template: `<div testThumbAdapter></div>`
})
class ThumbTestHostComponent {}

interface FakeTimelineInit {
  source: HTMLElement;
  axis: 'x' | 'y';
}

describe('ThumbAdapter (W5D-U2 / T3_ts_dui-S07-13)', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  function setup() {
    const polyfillSignal = signal<ScrollTimelineFunc | null>(null);
    const viewportEl = document.createElement('div');
    const createdTimelines: FakeTimelineInit[] = [];
    const createdAnimations: Array<{ cancel: jasmine.Spy }> = [];

    const managerMock = {
      scrollTimelinePolyfill: polyfillSignal
    };
    const cmpMock = {
      disableInteraction: signal(true),
      dragging: signal<'x' | 'y' | 'none'>('none'),
      viewport: { nativeElement: viewportEl }
    };
    const controlMock = {
      axis: 'y' as const,
      rectSizeProperty: 'height' as const,
      offsetProperty: 'offsetY' as const,
      clientProperty: 'clientY' as const,
      viewportScrollMax: 400,
      instantScrollTo: jasmine.createSpy('instantScrollTo')
    };
    const trackMock = {
      size: 200,
      offset: 0
    };

    TestBed.configureTestingModule({
      imports: [ThumbTestHostComponent],
      providers: [
        { provide: ScrollbarManager, useValue: managerMock },
        { provide: NG_SCROLLBAR, useValue: cmpMock },
        { provide: SCROLLBAR_CONTROL, useValue: controlMock },
        { provide: TrackAdapter, useValue: trackMock }
      ]
    });

    const fixture = TestBed.createComponent(ThumbTestHostComponent);
    const thumbEl = fixture.nativeElement.querySelector('div') as HTMLDivElement;
    Object.defineProperty(thumbEl, 'animate', {
      configurable: true,
      value: jasmine.createSpy('animate').and.callFake(() => {
        const anim = { cancel: jasmine.createSpy('cancel') };
        createdAnimations.push(anim);
        return anim;
      })
    });

    fixture.detectChanges();
    const directive = fixture.debugElement.children[0].injector.get(TestThumbDirective);

    const makePolyfillCtor = (): ScrollTimelineFunc => {
      function FakeScrollTimeline(this: FakeTimelineInit, opts: FakeTimelineInit): void {
        this.source = opts.source;
        this.axis = opts.axis;
        createdTimelines.push(opts);
      }
      return FakeScrollTimeline as ScrollTimelineFunc;
    };

    return { fixture, directive, polyfillSignal, viewportEl, createdTimelines, createdAnimations, makePolyfillCtor };
  }

  it('starts polyfill animation bound to viewport and cancels it when ThumbAdapter is destroyed', () => {
    const { fixture, directive, polyfillSignal, viewportEl, createdTimelines, createdAnimations, makePolyfillCtor } = setup();

    expect(directive._animation).toBeUndefined();

    polyfillSignal.set(makePolyfillCtor());
    fixture.detectChanges();

    expect(createdTimelines.length).toBe(1);
    expect(createdTimelines[0]).toEqual({ source: viewportEl, axis: 'y' });
    expect(createdAnimations.length).toBe(1);
    expect(directive._animation).toBeDefined();
    expect(createdAnimations[0].cancel).not.toHaveBeenCalled();

    fixture.destroy();
    expect(createdAnimations[0].cancel).toHaveBeenCalledTimes(1);
    expect(directive._animation).toBeNull();
  });

  it('cancels previous animation before starting a replacement when polyfill signal updates', () => {
    const { fixture, directive, polyfillSignal, createdAnimations, makePolyfillCtor } = setup();

    polyfillSignal.set(makePolyfillCtor());
    fixture.detectChanges();
    expect(createdAnimations.length).toBe(1);

    // Replacing polyfill must cancel the old animation first
    polyfillSignal.set(makePolyfillCtor());
    fixture.detectChanges();
    expect(createdAnimations[0].cancel).toHaveBeenCalledTimes(1);
    expect(createdAnimations.length).toBe(2);
    expect(createdAnimations[1].cancel).not.toHaveBeenCalled();

    // Clearing polyfill must cancel the active animation and leave _animation null
    polyfillSignal.set(null);
    fixture.detectChanges();
    expect(createdAnimations[1].cancel).toHaveBeenCalledTimes(1);
    expect(directive._animation).toBeNull();

    fixture.destroy();
  });
});

/**
 * @fileoverview Regression tests for MatCarouselSlideComponent CSS injection protection (T3_ts_dui-S01-03) and MatCarouselComponent lifecycle/timer/animation cleanup (T3_ts_dui-S01-09).
 * @zh MatCarouselSlideComponent CSS 注入防护（T3_ts_dui-S01-03）与 MatCarouselComponent 资源/定时器/动画清理回归测试（T3_ts_dui-S01-09）。
 */

import { AnimationBuilder, AnimationFactory, AnimationMetadata, AnimationPlayer } from '@angular/animations';
import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, ViewChild } from '@angular/core';
import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { DomSanitizer } from '@angular/platform-browser';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatCarouselSlideComponent } from './carousel-slide/carousel-slide.component';
import { MatCarouselComponent } from './carousel.component';

class FakeAnimationPlayer implements AnimationPlayer {
  public parentPlayer: AnimationPlayer | null = null;
  public totalTime = 250;
  public destroyed = false;
  public played = false;
  private startCallbacks: Array<() => void> = [];
  private doneCallbacks: Array<() => void> = [];
  private destroyCallbacks: Array<() => void> = [];

  onDone(fn: () => void): void {
    this.doneCallbacks.push(fn);
  }
  onStart(fn: () => void): void {
    this.startCallbacks.push(fn);
  }
  onDestroy(fn: () => void): void {
    this.destroyCallbacks.push(fn);
  }
  init(): void {}
  hasStarted(): boolean {
    return this.played;
  }
  play(): void {
    this.played = true;
    this.startCallbacks.forEach((cb) => cb());
  }
  pause(): void {}
  restart(): void {}
  finish(): void {
    this.triggerDone();
  }
  destroy(): void {
    this.destroyed = true;
    this.destroyCallbacks.forEach((cb) => cb());
  }
  reset(): void {}
  setPosition(): void {}
  getPosition(): number {
    return 0;
  }
  triggerDone(): void {
    this.doneCallbacks.forEach((cb) => cb());
  }
}

class ControlledAnimationBuilder extends AnimationBuilder {
  public players: FakeAnimationPlayer[] = [];

  build(_animation: AnimationMetadata | AnimationMetadata[]): AnimationFactory {
    return {
      create: (): AnimationPlayer => {
        const player = new FakeAnimationPlayer();
        this.players.push(player);
        return player;
      },
    };
  }
}

@Component({
  template: `
    <mat-carousel
      [autoplay]="autoplay"
      [interval]="interval"
      [loop]="true"
      [hideArrows]="true"
      [hideIndicators]="true"
    >
      <mat-carousel-slide [image]="slideImage">Slide 1</mat-carousel-slide>
      <mat-carousel-slide [image]="'/assets/second.png'">Slide 2</mat-carousel-slide>
    </mat-carousel>
  `,
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Default,
})
class CarouselHostComponent {
  @ViewChild(MatCarouselComponent) carousel!: MatCarouselComponent;
  @ViewChild(MatCarouselSlideComponent) firstSlide!: MatCarouselSlideComponent;
  autoplay = false;
  interval = 1000;
  slideImage = 'https://example.com/banner.png';
}

describe('MatCarouselSlideComponent CSS injection protection (T3_ts_dui-S01-03)', () => {
  let sanitizer: DomSanitizer;
  let bypassSpy: jasmine.Spy;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CommonModule, NoopAnimationsModule, MatButtonModule, MatIconModule],
      declarations: [MatCarouselComponent, MatCarouselSlideComponent, CarouselHostComponent],
    }).compileComponents();

    sanitizer = TestBed.inject(DomSanitizer);
    bypassSpy = spyOn(sanitizer, 'bypassSecurityTrustStyle').and.callThrough();
  });

  it('accepts http(s) and restricted relative URLs without bypassSecurityTrustStyle and reacts to dynamic updates', () => {
    const fixture = TestBed.createComponent(CarouselHostComponent);
    fixture.detectChanges(false);
    fixture.detectChanges();

    const slide = fixture.componentInstance.firstSlide;
    expect(slide.image).toBe('url("https://example.com/banner.png")');
    expect(bypassSpy).not.toHaveBeenCalled();

    // Dynamic update after init must take effect immediately
    fixture.componentInstance.slideImage = './images/hero.webp';
    fixture.detectChanges();
    expect(slide.image).toBe('url("./images/hero.webp")');

    fixture.componentInstance.slideImage = '/static/bg.jpg';
    fixture.detectChanges();
    expect(slide.image).toBe('url("/static/bg.jpg")');

    fixture.componentInstance.slideImage = '../img/pic.png';
    fixture.detectChanges();
    expect(slide.image).toBe('url("../img/pic.png")');

    fixture.componentInstance.slideImage = 'assets/icon.png';
    fixture.detectChanges();
    expect(slide.image).toBe('url("assets/icon.png")');

    expect(bypassSpy).not.toHaveBeenCalled();
  });

  it('escapes quotes and backslashes in URLs so CSS string breakout is impossible', () => {
    const slide = new MatCarouselSlideComponent(sanitizer);
    slide.image = 'https://example.com/a.png"); background: red; --x:(\\"';

    const value = String(slide.image);
    expect(value).toBe('url("https://example.com/a.png\\"); background: red; --x:(\\\\\\"")');
    // Unescaped double quote must only appear at start/end of url("...")
    const inner = value.slice('url("'.length, -'")'.length);
    expect(inner.replace(/\\"/g, '')).not.toContain('"');
    expect(bypassSpy).not.toHaveBeenCalled();
  });

  it('rejects dangerous schemes, protocol-relative URLs, control characters, and empty values', () => {
    const slide = new MatCarouselSlideComponent(sanitizer);
    const maliciousInputs: string[] = [
      'javascript:alert(1)',
      'JAVASCRIPT:alert(1)',
      'vbscript:msgbox(1)',
      'data:image/svg+xml,<svg onload=alert(1)>',
      'data:text/html,<script>alert(1)</script>',
      'file:///etc/passwd',
      'blob:https://example.com/123',
      '//evil.example.com/tracker.png',
      '/\\evil.example.com/a.png',
      '\\evil.example.com\\a.png',
      'https://example.com/a\n.png',
      'https://example.com/a\r\n.png',
      '   ',
      '',
    ];

    for (const bad of maliciousInputs) {
      slide.image = bad;
      expect(slide.image).toBe('');
    }
    expect(bypassSpy).not.toHaveBeenCalled();
  });
});

describe('MatCarouselComponent cleanup and timer deduplication (T3_ts_dui-S01-09)', () => {
  let animBuilder: ControlledAnimationBuilder;

  beforeEach(async () => {
    animBuilder = new ControlledAnimationBuilder();
    await TestBed.configureTestingModule({
      imports: [CommonModule, MatButtonModule, MatIconModule],
      declarations: [MatCarouselComponent, MatCarouselSlideComponent, CarouselHostComponent],
      providers: [{ provide: AnimationBuilder, useValue: animBuilder }],
    }).compileComponents();
  });

  it('destroys ListKeyManager and in-flight AnimationPlayer on ngOnDestroy without emitting change afterwards', () => {
    const fixture = TestBed.createComponent(CarouselHostComponent);
    fixture.detectChanges(false);
    fixture.detectChanges();

    const carousel = fixture.componentInstance.carousel;
    const keyManagerDestroySpy = spyOn(carousel.listKeyManager, 'destroy').and.callThrough();
    const changeEvents: number[] = [];
    carousel.change.subscribe((idx: number) => changeEvents.push(idx));

    // Trigger slide transition which starts an in-flight animation
    carousel.next();
    expect(animBuilder.players.length).toBe(1);
    const activePlayer = animBuilder.players[0];
    expect(activePlayer.played).toBe(true);
    expect(activePlayer.destroyed).toBe(false);

    // Destroy component while animation is still running
    fixture.destroy();
    expect(keyManagerDestroySpy).toHaveBeenCalledTimes(1);
    expect(activePlayer.destroyed).toBe(true);

    // Late onDone after destroy must NOT emit change or throw
    expect(() => activePlayer.triggerDone()).not.toThrow();
    expect(changeEvents.length).toBe(0);
  });

  it('deduplicates autoplay timers across repeated onMouseLeave calls and guards uninitialized timer$', fakeAsync(() => {
    const fixture = TestBed.createComponent(CarouselHostComponent);
    fixture.componentInstance.autoplay = true;
    fixture.componentInstance.interval = 1000;
    fixture.detectChanges(false);
    fixture.detectChanges();

    const carousel = fixture.componentInstance.carousel;
    const nextSpy = spyOn(carousel.listKeyManager, 'setNextItemActive');

    // Simulate repeated mouseleave without mouseenter (or initial hover before mouseleave)
    carousel.onMouseLeave();
    carousel.onMouseLeave();
    carousel.onMouseLeave();

    tick(1050);
    // Only ONE active interval subscription should fire per interval tick
    expect(nextSpy).toHaveBeenCalledTimes(1);

    fixture.destroy();
    tick(3000);
    // No further ticks after destroy
    expect(nextSpy).toHaveBeenCalledTimes(1);
  }));

  it('does not throw if onMouseLeave is invoked before ngAfterViewInit initializes timer$', () => {
    const fixture = TestBed.createComponent(CarouselHostComponent);
    const carousel = fixture.debugElement.children[0].componentInstance as MatCarouselComponent;
    // Before detectChanges(), timer$ is still undefined
    expect(() => carousel.onMouseLeave()).not.toThrow();
    fixture.destroy();
  });
});

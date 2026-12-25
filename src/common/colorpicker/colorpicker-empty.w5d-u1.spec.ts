/**
 * @fileoverview Rendering tests for color pickers opened without a value (T3_ts_dui-S01-17).
 * @zh 取色板在没有值时真实渲染的回归测试（T3_ts_dui-S01-17）。
 */

import { ChangeDetectorRef, Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { TranslateModule } from '@dotos1/dui/translator';
import { ColorEvent, ColorWrap } from './common/color-wrap.component';
import { ChromeComponent } from './components/chrome/chrome.component';
import { ColorChromeModule } from './components/chrome/chrome.module';
import { CompactComponent } from './components/compact/compact.component';
import { ColorCompactModule } from './components/compact/compact.module';
import { SketchComponent } from './components/sketch/sketch.component';
import { ColorSketchModule } from './components/sketch/sketch.module';

const PICKERS: Array<[string, Type<ColorWrap>]> = [
  ['sketch', SketchComponent],
  ['chrome', ChromeComponent],
  ['compact', CompactComponent],
];

describe('color pickers rendered without a value', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [NoopAnimationsModule, TranslateModule.forRoot(), ColorSketchModule, ColorChromeModule, ColorCompactModule],
    });
  });

  function open(type: Type<ColorWrap>, value: string | undefined | null): { fixture: ComponentFixture<ColorWrap>; emitted: ColorEvent[] } {
    const fixture = TestBed.createComponent(type);
    const emitted: ColorEvent[] = [];
    fixture.componentInstance.onChange.subscribe((e: ColorEvent) => emitted.push(e));
    fixture.componentInstance.color = value;
    return { fixture, emitted };
  }

  // OnPush 组件要从它自己的注入器取 ChangeDetectorRef 才会重绘（真实操作由 DOM 事件触发）
  function refresh(fixture: ComponentFixture<ColorWrap>): void {
    fixture.debugElement.injector.get(ChangeDetectorRef).markForCheck();
  }

  for (const [name, type] of PICKERS) {
    it(`${name}: 空值能打开、不发变更，首次选色正常`, () => {
      for (const empty of [undefined, null]) {
        const { fixture, emitted } = open(type, empty);
        expect(() => fixture.detectChanges()).not.toThrow();
        expect(emitted.length).toBe(0);
        expect(fixture.componentInstance.hex).toBeUndefined();

        fixture.componentInstance.handleChange({ hex: '#336699', source: 'hex' }, new Event('change'));
        refresh(fixture);
        expect(() => fixture.detectChanges()).not.toThrow();
        expect(emitted.map((e) => e.color.hex)).toEqual(['#336699']);
        fixture.destroy();
      }
    });
  }

  it('sketch: 空值时拖动色域能选出颜色；清空后预览块不留旧颜色', () => {
    const { fixture, emitted } = open(SketchComponent, undefined);
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    const preview = host.querySelector<HTMLElement>('.sketch-active');
    expect(preview?.style.background).toBe('');

    const sketch = fixture.componentInstance;
    sketch.handleChange({ h: 0, s: 1, v: 0.5, a: 1, source: 'rgb' }, new Event('mousedown'));
    expect(emitted.length).toBe(1);
    expect(emitted[0].color.hex).toBe('#800000');
    refresh(fixture);
    fixture.detectChanges();
    expect(preview?.style.background).toContain('128, 0, 0');

    sketch.color = undefined;
    sketch.ngOnChanges();
    refresh(fixture);
    fixture.detectChanges();
    expect(preview?.style.background).toBe('');
  });
});

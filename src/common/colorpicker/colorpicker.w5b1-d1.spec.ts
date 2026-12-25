/**
 * @fileoverview Regression tests for SaturationComponent white gradient class (T3_ts_dui-S02-01) and ChromeFieldsComponent numeric/zero handling (T3_ts_dui-S02-02).
 * @zh SaturationComponent 白色饱和度渐变类名（T3_ts_dui-S02-01）与 ChromeFieldsComponent 数值/零值处理（T3_ts_dui-S02-02）回归测试。
 */

import { TestBed } from '@angular/core/testing';
import { SaturationComponent, SaturationModule } from './common/saturation.component';
import { ChromeFieldsComponent } from './components/chrome/chrome-fields.component';
import { simpleCheckForValidColor, toState } from './common/helpers/color';

describe('SaturationComponent template class (T3_ts_dui-S02-01)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SaturationModule],
    }).compileComponents();
  });

  it('renders .saturation-white together with .ltr-canvas and never renders broken .ltr-canvas-white', () => {
    const fixture = TestBed.createComponent(SaturationComponent);
    fixture.componentInstance.hsl = { h: 180, s: 0.5, l: 0.5, a: 1 };
    fixture.componentInstance.hsv = { h: 180, s: 0.5, v: 0.8, a: 1 };
    fixture.componentInstance.ngOnChanges();
    fixture.detectChanges();

    const hostEl: HTMLElement = fixture.nativeElement;
    const whiteLayer = hostEl.querySelector('.saturation-white');
    expect(whiteLayer).not.toBeNull();
    expect(whiteLayer!.classList.contains('ltr-canvas')).toBe(true);
    expect(hostEl.querySelector('.ltr-canvas-white')).toBeNull();
    expect(hostEl.querySelector('.saturation-black')).not.toBeNull();
  });
});

describe('ChromeFieldsComponent.handleChange (T3_ts_dui-S02-02)', () => {
  let comp: ChromeFieldsComponent;
  let emitted: Array<{ data: Record<string, unknown>; $event: unknown }>;

  beforeEach(() => {
    comp = new ChromeFieldsComponent();
    comp.hsl = { h: 120, s: 0.5, l: 0.6, a: 0.8 };
    comp.rgb = { r: 64, g: 191, b: 64, a: 0.8 };
    comp.hex = '#40bf40';
    comp.disableAlpha = false;
    emitted = [];
    comp.onChange.subscribe((ev: { data: Record<string, unknown>; $event: unknown }) => emitted.push(ev));
  });

  it('handles numeric s and l values from arrow keys without throwing TypeError and emits valid HSL percentage', () => {
    expect(() => comp.handleChange({ data: { s: 49 }, $event: {} })).not.toThrow();
    expect(emitted.length).toBe(1);
    expect(emitted[0].data).toEqual({ h: 120, s: '49%', l: '60%', source: 'hsl' });
    expect(simpleCheckForValidColor(emitted[0].data)).toBeTruthy();
    expect(toState(emitted[0].data).hsl.s).toBeCloseTo(0.49, 2);

    expect(() => comp.handleChange({ data: { l: 1 }, $event: {} })).not.toThrow();
    expect(emitted[1].data).toEqual({ h: 120, s: '50%', l: '1%', source: 'hsl' });
    expect(toState(emitted[1].data).hsl.l).toBeCloseTo(0.01, 2);
  });

  it('preserves numeric 0 values across RGB, Alpha, and HSL channels instead of dropping them as falsy', () => {
    comp.handleChange({ data: { r: 0 }, $event: {} });
    expect(emitted[0].data).toEqual({ r: 0, g: 191, b: 64, source: 'rgb' });

    comp.handleChange({ data: { g: 0 }, $event: {} });
    expect(emitted[1].data).toEqual({ r: 64, g: 0, b: 64, source: 'rgb' });

    comp.handleChange({ data: { b: 0 }, $event: {} });
    expect(emitted[2].data).toEqual({ r: 64, g: 191, b: 0, source: 'rgb' });

    comp.handleChange({ data: { a: 0 }, $event: {} });
    expect(emitted[3].data).toEqual({ h: 120, s: 0.5, l: 0.6, a: 0, source: 'rgb' });

    comp.handleChange({ data: { h: 0 }, $event: {} });
    expect(emitted[4].data).toEqual({ h: 0, s: '50%', l: '60%', source: 'hsl' });

    comp.handleChange({ data: { s: 0 }, $event: {} });
    expect(emitted[5].data).toEqual({ h: 120, s: '0%', l: '60%', source: 'hsl' });

    comp.handleChange({ data: { l: 0 }, $event: {} });
    expect(emitted[6].data).toEqual({ h: 120, s: '50%', l: '0%', source: 'hsl' });
  });

  it('输入框被删空时沿用原值，不当成 0', () => {
    comp.handleChange({ data: { r: '' }, $event: {} });
    expect(emitted[0].data).toEqual({ r: 64, g: 191, b: 64, source: 'rgb' });
    comp.handleChange({ data: { a: '' }, $event: {} });
    expect(emitted.length).toBe(1);
  });

  it('continues to handle normal string percentage HSL and hex inputs', () => {
    comp.handleChange({ data: { s: '75%' }, $event: {} });
    expect(emitted[0].data).toEqual({ h: 120, s: '75%', l: '60%', source: 'hsl' });

    comp.handleChange({ data: { hex: '#ff0000' }, $event: {} });
    expect(emitted[1].data).toEqual({ hex: 'ff0000ff', source: 'hex' });
  });
});

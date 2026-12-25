/**
 * @fileoverview Regression tests for ColorWrap (T3_ts_dui-S01-17), AlphaComponent (T3_ts_dui-S01-18), and EditableInputComponent (T3_ts_dui-S02-03).
 * @zh ColorWrap（T3_ts_dui-S01-17）、AlphaComponent（T3_ts_dui-S01-18）与 EditableInputComponent（T3_ts_dui-S02-03）回归测试。
 */

import { ESCAPE } from '@angular/cdk/keycodes';
import { AlphaComponent } from './common/alpha.component';
import { ColorWrap } from './common/color-wrap.component';
import { EditableInputComponent } from './common/editable-input.component';
import { ChromeComponent } from './components/chrome/chrome.component';
import { SketchComponent } from './components/sketch/sketch.component';

describe('ColorWrap null-safety (T3_ts_dui-S01-17)', () => {
  it('initializes valid color normally and closes host on Escape', () => {
    const wrap = new ColorWrap();
    const closeSpy = jasmine.createSpy('close');
    wrap.host = { close: closeSpy };
    wrap.color = '#336699';

    wrap.ngOnInit();
    expect(wrap.hex).toBe('#336699');
    expect(wrap.currentColor).toBe('#336699');
    expect(wrap.rgb).toBeDefined();

    const escEvent = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
    Object.defineProperty(escEvent, 'keyCode', { value: ESCAPE });
    wrap._handleKeydown(escEvent);
    expect(closeSpy).toHaveBeenCalledTimes(1);
    expect(escEvent.defaultPrevented).toBe(true);

    expect(() => wrap.ngOnDestroy()).not.toThrow();
  });

  it('does not throw in ngOnInit when initial color is undefined or null', () => {
    const wrapUndefined = new ColorWrap();
    wrapUndefined.color = undefined;
    expect(() => wrapUndefined.ngOnInit()).not.toThrow();
    expect(wrapUndefined.hex).toBeUndefined();
    expect(wrapUndefined.rgb).toBeUndefined();
    expect(wrapUndefined.hsl).toBeUndefined();
    wrapUndefined.ngOnDestroy();

    const wrapNull = new ColorWrap();
    wrapNull.color = JSON.parse('null');
    expect(() => wrapNull.ngOnInit()).not.toThrow();
    expect(wrapNull.hex).toBeUndefined();
    wrapNull.ngOnDestroy();
  });

  it('does not throw on Escape without host or ngOnDestroy before ngOnInit', () => {
    const wrap = new ColorWrap();
    const escEvent = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
    Object.defineProperty(escEvent, 'keyCode', { value: ESCAPE });

    expect(() => wrap._handleKeydown(escEvent)).not.toThrow();
    expect(() => wrap.ngOnDestroy()).not.toThrow();
  });

  it('handles empty/null init and clear ngOnChanges safely in SketchComponent and ChromeComponent subclasses', () => {
    const createSubclasses = (): Array<SketchComponent | ChromeComponent> => [
      new SketchComponent(),
      new ChromeComponent(),
    ];

    for (const picker of createSubclasses()) {
      const afterValidSpy = spyOn(picker, 'afterValidChange').and.callThrough();

      // Empty undefined initial color -> ngOnInit must not throw or call afterValidChange
      picker.color = undefined;
      expect(() => picker.ngOnInit()).not.toThrow();
      expect(picker.rgb).toBeUndefined();
      expect(afterValidSpy).not.toHaveBeenCalled();

      // Null initial color -> ngOnChanges must not throw or call afterValidChange
      picker.color = JSON.parse('null');
      expect(() => picker.ngOnChanges()).not.toThrow();
      expect(afterValidSpy).not.toHaveBeenCalled();

      // Valid color -> calls afterValidChange and computes activeBackground
      picker.color = '#336699';
      expect(() => picker.ngOnChanges()).not.toThrow();
      expect(afterValidSpy).toHaveBeenCalledTimes(1);
      expect(picker.activeBackground).toBe('rgba(51, 102, 153, 1)');

      // Clearing color -> resets rgb without throwing or calling afterValidChange again
      afterValidSpy.calls.reset();
      picker.color = undefined;
      expect(() => picker.ngOnChanges()).not.toThrow();
      expect(picker.rgb).toBeUndefined();
      expect(afterValidSpy).not.toHaveBeenCalled();

      picker.ngOnDestroy();
    }

    // Null color directly on fresh ngOnInit for both subclasses
    for (const picker of createSubclasses()) {
      const afterValidSpy = spyOn(picker, 'afterValidChange').and.callThrough();
      picker.color = JSON.parse('null');
      expect(() => picker.ngOnInit()).not.toThrow();
      expect(picker.rgb).toBeUndefined();
      expect(afterValidSpy).not.toHaveBeenCalled();
      picker.ngOnDestroy();
    }
  });
});

describe('AlphaComponent null and divide-by-zero safety (T3_ts_dui-S01-18)', () => {
  it('updates gradient and emits valid alpha on normal rgb/hsl inputs', () => {
    const comp = new AlphaComponent();
    const emitted: Array<{ data: { a: number; h: number; s: number; l: number; source: string } }> = [];
    comp.onChange.subscribe((ev: { data: { a: number; h: number; s: number; l: number; source: string } }) =>
      emitted.push(ev),
    );

    comp.rgb = { r: 255, g: 0, b: 128, a: 0.5 };
    comp.hsl = { h: 330, s: 1, l: 0.5, a: 0.5 };
    comp.direction = 'horizontal';
    comp.ngOnChanges();

    expect(comp.pointerLeft).toBe(50);
    expect(comp.gradient['background']).toContain('rgba(255,0,128, 1)');

    comp.handleChange({
      top: 0,
      left: 75,
      containerHeight: 20,
      containerWidth: 100,
      $event: new Event('mousemove'),
    });
    expect(emitted.length).toBe(1);
    expect(emitted[0].data.a).toBe(0.75);
  });

  it('guards undefined rgb/hsl on color clear and zero/non-positive container dimensions', () => {
    const comp = new AlphaComponent();
    const emitted: unknown[] = [];
    comp.onChange.subscribe((ev: unknown) => emitted.push(ev));

    // Cleared rgb -> ngOnChanges must not throw
    comp.rgb = undefined;
    expect(() => comp.ngOnChanges()).not.toThrow();

    // Cleared hsl -> handleChange must not throw or emit
    comp.hsl = undefined;
    expect(
      comp.handleChange({
        top: 10,
        left: 10,
        containerHeight: 100,
        containerWidth: 100,
        $event: new Event('mousemove'),
      }),
    ).toBeNull();
    expect(emitted.length).toBe(0);

    // Zero container width (horizontal) or zero container height (vertical) -> must NOT divide by zero or emit NaN
    comp.hsl = { h: 200, s: 0.5, l: 0.5, a: 0.5 };
    comp.direction = 'horizontal';
    expect(
      comp.handleChange({
        top: 0,
        left: 0,
        containerHeight: 20,
        containerWidth: 0,
        $event: new Event('mousemove'),
      }),
    ).toBeNull();
    expect(
      comp.handleChange({
        top: 0,
        left: Number.NaN,
        containerHeight: 20,
        containerWidth: 100,
        $event: new Event('mousemove'),
      }),
    ).toBeNull();

    comp.direction = 'vertical';
    expect(
      comp.handleChange({
        top: 0,
        left: 0,
        containerHeight: 0,
        containerWidth: 20,
        $event: new Event('mousemove'),
      }),
    ).toBeNull();
    expect(emitted.length).toBe(0);
  });
});

describe('EditableInputComponent drag subscription cleanup and numeric parsing (T3_ts_dui-S02-03)', () => {
  let comp: EditableInputComponent;

  beforeEach(() => {
    comp = new EditableInputComponent();
    comp.label = 'r';
    comp.dragLabel = true;
    comp.dragMax = 255;
  });

  afterEach(() => {
    comp.ngOnDestroy();
  });

  it('deduplicates document mousemove/mouseup subscriptions across repeated mousedown calls', () => {
    comp.value = 10;
    const handleDragSpy = spyOn(comp, 'handleDrag').and.callThrough();

    // Simulate repeated mousedown without intermediate mouseup (e.g. pointer released outside window)
    const down1 = new MouseEvent('mousedown', { cancelable: true });
    const down2 = new MouseEvent('mousedown', { cancelable: true });
    const down3 = new MouseEvent('mousedown', { cancelable: true });
    comp.handleMousedown(down1);
    comp.handleMousedown(down2);
    comp.handleMousedown(down3);

    handleDragSpy.calls.reset();

    const moveEvent = new MouseEvent('mousemove');
    Object.defineProperty(moveEvent, 'movementX', { value: 5 });
    document.dispatchEvent(moveEvent);

    // Must only invoke handleDrag ONCE (old subscriptions were unsubscribed)
    expect(handleDragSpy).toHaveBeenCalledTimes(1);

    // After ngOnDestroy, no document listeners remain
    comp.ngOnDestroy();
    handleDragSpy.calls.reset();
    document.dispatchEvent(moveEvent);
    expect(handleDragSpy).not.toHaveBeenCalled();
  });

  it('adds movementX numerically even when value is a numeric string and ignores non-numeric strings', () => {
    const emitted: Array<{ data: Record<string, number> }> = [];
    comp.onChange.subscribe((ev: { data: Record<string, number> }) => emitted.push(ev));

    // Numeric string value must compute 10 + 5 = 15, NOT "105"
    comp.value = '10';
    comp.handleDrag({ movementX: 5 });
    expect(emitted.length).toBe(1);
    expect(emitted[0].data['r']).toBe(15);

    // Non-numeric / empty string / missing movementX must not emit NaN
    comp.value = 'ff00aa';
    comp.handleDrag({ movementX: 5 });
    comp.value = '';
    comp.handleDrag({ movementX: 5 });
    comp.value = 20;
    comp.handleDrag({ movementX: undefined });
    expect(emitted.length).toBe(1);
  });
});

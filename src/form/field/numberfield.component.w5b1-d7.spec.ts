/**
 * @fileoverview Regression tests for NumberFieldComponent unit conversion (Wave 5B-1 Batch D7, Item T3_ts_dui-S14-05).
 * @zh NumberFieldComponent 单位换算回归测试（Wave 5B-1 Batch D7，缺陷 T3_ts_dui-S14-05）。
 */

import { ElementRef } from '@angular/core';
import { FormControl } from '@angular/forms';
import { TranslateService } from '@dotos1/dui/translator';
import { NumberFieldComponent, normalizeUnit } from './numberfield.component';

function createNumberField(unit: unknown, initialValue: number | null = null): {
  comp: NumberFieldComponent;
  modelControl: FormControl<number | null>;
} {
  const modelControl = new FormControl<number | null>(initialValue);
  const translate: TranslateService = Object.assign(Object.create(TranslateService.prototype), {
    instant: (k: string) => k,
  });
  const comp = new NumberFieldComponent(new ElementRef(document.createElement('div')), translate);
  comp.field = {
    xtype: 'number-field',
    unit,
    formControl: modelControl,
    validation: { messages: {}, show: false },
  };
  comp.init();
  return { comp, modelControl };
}

describe('NumberFieldComponent unit conversion (Wave 5B-1 D7 / T3_ts_dui-S14-05)', () => {
  it('normalizeUnit sanitizes zero/NaN/infinite factor and invalid offset to safe defaults', () => {
    const cfg = normalizeUnit({
      nativeUnit: 'm',
      units: [
        { id: 'm', name: 'Meter', factor: 1, offset: 0 },
        { id: 'zero', name: 'Zero', factor: 0, offset: 10 },
        { id: 'empty', name: 'Empty', factor: '', offset: '' },
        { id: 'bad', name: 'Bad', factor: 'abc', offset: 'xyz' },
        { id: 'inf', name: 'Inf', factor: Infinity, offset: -Infinity },
      ],
    });
    expect(cfg).not.toBeNull();
    expect(cfg?.units.find((u) => u.id === 'zero')).toEqual({ id: 'zero', name: 'Zero', factor: 1, offset: 10 });
    expect(cfg?.units.find((u) => u.id === 'empty')).toEqual({ id: 'empty', name: 'Empty', factor: 1, offset: 0 });
    expect(cfg?.units.find((u) => u.id === 'bad')).toEqual({ id: 'bad', name: 'Bad', factor: 1, offset: 0 });
    expect(cfg?.units.find((u) => u.id === 'inf')).toEqual({ id: 'inf', name: 'Inf', factor: 1, offset: 0 });
  });

  it('syncs non-native unit input immediately to native formControl without overwriting display control on blur', () => {
    const tempUnit = {
      nativeUnit: 'C',
      units: [
        { id: 'C', name: 'Celsius', factor: 1, offset: 0 },
        { id: 'F', name: 'Fahrenheit', factor: 1.8, offset: 32 },
      ],
    };
    const { comp, modelControl } = createNumberField(tempUnit, 0);

    // Switch to Fahrenheit -> 0 C displays as 32 F while model stays 0
    comp.unitchange({ value: 'F' });
    expect(comp.field.inputValue).toBe(32);
    expect(comp.formControl.value).toBe(32);
    expect(modelControl.value).toBe(0);

    // Simulate live input (before blur!): user types 212 F -> model immediately becomes 100 C
    comp.formControl.setValue(212);
    expect(modelControl.value).toBeCloseTo(100, 10);
    expect(comp.field.inputValue).toBe(212);
    expect(comp.formControl.value).toBe(212);

    // Simulate blur (change event): display value stays 212 F (NOT overwritten with 100!)
    comp.onChange({});
    expect(modelControl.value).toBeCloseTo(100, 10);
    expect(comp.field.inputValue).toBe(212);
    expect(comp.formControl.value).toBe(212);

    comp.ngOnDestroy();
  });

  it('never writes Infinity or NaN even if units factor is mutated to 0 at runtime', () => {
    const { comp, modelControl } = createNumberField(
      {
        nativeUnit: 'C',
        units: [
          { id: 'C', name: 'C', factor: 1, offset: 0 },
          { id: 'X', name: 'X', factor: 2, offset: 10 },
        ],
      },
      5,
    );
    comp.units[1].factor = 0;
    comp.unitchange({ value: 'X' });
    comp.formControl.setValue(20);
    comp.onChange({});

    expect(Number.isFinite(modelControl.value)).toBe(true);
    expect(modelControl.value).toBe(10);
    comp.ngOnDestroy();
  });

  it('handles programmatic model updates, null clearing, disabled state sync, and 0 values cleanly', () => {
    const { comp, modelControl } = createNumberField(
      {
        nativeUnit: 'm',
        units: [
          { id: 'm', name: 'm', factor: 1, offset: 0 },
          { id: 'cm', name: 'cm', factor: 100, offset: 0 },
        ],
      },
      2,
    );

    comp.unitchange({ value: 'cm' });
    expect(comp.formControl.value).toBe(200);

    // Programmatic patchValue on model updates display control in current unit
    modelControl.patchValue(3.5);
    expect(comp.formControl.value).toBe(350);
    expect(comp.field.inputValue).toBe(350);

    // Clearing input writes null to native model
    comp.formControl.setValue(null);
    expect(modelControl.value).toBeNull();
    expect(comp.field.inputValue).toBeNull();

    // Entering 0 writes 0 to native model
    comp.formControl.setValue(0);
    expect(modelControl.value).toBe(0);

    // Disabling/enabling model syncs to display control
    modelControl.disable();
    expect(comp.formControl.disabled).toBe(true);
    modelControl.enable();
    expect(comp.formControl.disabled).toBe(false);

    comp.ngOnDestroy();
  });
});

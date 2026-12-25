/**
 * @fileoverview Regression tests for FormComponent.reset() (Wave 5B-1 Batch D7, Item T3_ts_dui-S13-04).
 * @zh FormComponent.reset() 回归测试（Wave 5B-1 Batch D7，缺陷 T3_ts_dui-S13-04）。
 */

import { AbstractControl, FormControl, FormGroup, ValidationErrors } from '@angular/forms';
import { FormComponent } from './form.component';

interface FormComponentHarness {
  field: { model: Record<string, unknown> };
  form: FormGroup;
  config: {
    items: Array<{
      name: string;
      inputValue?: unknown;
      defaultValue?: unknown;
      formControl: FormControl<unknown>;
    }>;
  };
  reset(): void;
  resetAllFields(): void;
}

describe('FormComponent.reset (Wave 5B-1 D7 / T3_ts_dui-S13-04)', () => {
  function crossFieldValidator(group: AbstractControl): ValidationErrors | null {
    const start = group.get('start')?.value;
    const end = group.get('end')?.value;
    if (start != null && end != null && Number(start) > Number(end)) {
      return { rangeInvalid: true };
    }
    return null;
  }

  function makeFormComponent(): {
    comp: FormComponentHarness;
    startCtrl: FormControl<number | null>;
    endCtrl: FormControl<number | null>;
  } {
    const startCtrl = new FormControl<number | null>(10);
    const endCtrl = new FormControl<number | null>(20);
    const group = new FormGroup(
      { start: startCtrl, end: endCtrl },
      { validators: [crossFieldValidator] },
    );

    const comp: FormComponentHarness = Object.create(FormComponent.prototype);
    comp.field = { model: { start: 10, end: 20 } };
    comp.form = group;
    comp.config = {
      items: [
        { name: 'start', inputValue: '10', defaultValue: 1, formControl: startCtrl },
        { name: 'end', inputValue: '20', defaultValue: 5, formControl: endCtrl },
      ],
    };
    return { comp, startCtrl, endCtrl };
  }

  it('preserves root FormGroup cross-field validators after reset()', () => {
    const { comp, startCtrl, endCtrl } = makeFormComponent();
    comp.reset();

    // Negative path: invalid cross-field input after reset must still fail validation
    startCtrl.setValue(50);
    endCtrl.setValue(10);
    comp.form.updateValueAndValidity();

    expect(comp.form.valid).toBe(false);
    expect(comp.form.errors).toEqual({ rangeInvalid: true });
  });

  it('resets model, defaults, inputValue, pristine/untouched and accepts valid input after reset()', () => {
    const { comp, startCtrl, endCtrl } = makeFormComponent();
    startCtrl.markAsDirty();
    startCtrl.markAsTouched();

    comp.reset();

    expect(comp.field.model).toEqual({});
    expect(startCtrl.value).toBe(1);
    expect(endCtrl.value).toBe(5);
    expect(comp.config.items[0].inputValue).toBeUndefined();
    expect(comp.form.pristine).toBe(true);
    expect(comp.form.untouched).toBe(true);
    expect(comp.form.valid).toBe(true);

    // Positive path: valid cross-field input passes validation
    startCtrl.setValue(3);
    endCtrl.setValue(8);
    comp.form.updateValueAndValidity();
    expect(comp.form.valid).toBe(true);
    expect(comp.form.errors).toBeNull();
  });
});

/**
 * @fileoverview Regression tests for FieldComponent.fieldChanges (Wave 5B-1 Batch D7, Item T3_ts_dui-S13-02).
 * @zh FieldComponent.fieldChanges 回归测试（Wave 5B-1 Batch D7，缺陷 T3_ts_dui-S13-02）。
 */

import { FormControl } from '@angular/forms';
import { Subject } from 'rxjs';
import { FieldComponent } from './field.component';

interface FieldLike {
  name?: string;
  options?: unknown;
  formControl?: FormControl<unknown>;
  modelOptions?: { updateOn?: string; debounce?: { default: number } };
  option: {
    formState?: Record<string, unknown> | null;
    detectChanges: jasmine.Spy;
    fieldChanges: Subject<unknown>;
  };
  [key: string]: unknown;
}

interface FieldComponentHarness {
  valueChangesUnsubscribe: () => void;
  fieldChanges(field: FieldLike): () => void;
}

function makeFieldComponent(): FieldComponentHarness {
  const comp: FieldComponentHarness = Object.create(FieldComponent.prototype);
  comp.valueChangesUnsubscribe = () => {};
  return comp;
}

function attachOption(
  target: Record<string, unknown>,
  option: FieldLike['option'],
): FieldLike {
  // Mirrors CoreExtension.prePopulate: `option` is a non-enumerable getter on each field.
  Object.defineProperty(target, 'option', {
    get: () => option,
    configurable: true,
    enumerable: false,
  });
  return target as FieldLike;
}

describe('FieldComponent.fieldChanges (Wave 5B-1 D7 / T3_ts_dui-S13-02)', () => {
  it('does not create or pollute field.options on plain fields or array-options fields', () => {
    const detectChanges = jasmine.createSpy('detectChanges');
    const sharedFormState: Record<string, unknown> = { mode: 'edit', readonlyAll: false };
    const opt = { formState: sharedFormState, detectChanges, fieldChanges: new Subject() };

    const plainField = attachOption({}, opt);
    const selectOptions = [{ label: 'Option A', value: 'a' }];
    const selectField = attachOption({ options: selectOptions }, opt);

    const comp1 = makeFieldComponent();
    const comp2 = makeFieldComponent();
    const unsub1 = comp1.fieldChanges(plainField);
    const unsub2 = comp2.fieldChanges(selectField);

    expect('options' in plainField).toBe(false);
    expect(plainField.options).toBeUndefined();
    expect(Array.isArray(selectField.options)).toBe(true);
    expect('formState' in (selectField.options as object)).toBe(false);

    unsub1();
    unsub2();
  });

  it('triggers detectChanges for all fields observing shared option.formState and cleans up on unsubscribe', () => {
    const detectChanges = jasmine.createSpy('detectChanges');
    const sharedOption = {
      formState: { disabled: false } as Record<string, unknown>,
      detectChanges,
      fieldChanges: new Subject(),
    };
    const field1 = attachOption({}, sharedOption);
    const field2 = attachOption({}, sharedOption);

    const comp1 = makeFieldComponent();
    const comp2 = makeFieldComponent();
    const unsub1 = comp1.fieldChanges(field1);
    const unsub2 = comp2.fieldChanges(field2);

    detectChanges.calls.reset();
    sharedOption.formState['disabled'] = true;

    expect(detectChanges).toHaveBeenCalledTimes(2);
    expect(detectChanges).toHaveBeenCalledWith(field1);
    expect(detectChanges).toHaveBeenCalledWith(field2);

    detectChanges.calls.reset();
    unsub1();
    sharedOption.formState['disabled'] = false;

    expect(detectChanges).toHaveBeenCalledTimes(1);
    expect(detectChanges).toHaveBeenCalledWith(field2);

    unsub2();
  });

  it('handles missing or null option.formState without throwing', () => {
    const comp = makeFieldComponent();
    const opt: FieldLike['option'] = {
      formState: undefined,
      detectChanges: jasmine.createSpy('detectChanges'),
      fieldChanges: new Subject(),
    };
    const field = attachOption({}, opt);
    expect(() => comp.fieldChanges(field)()).not.toThrow();

    opt.formState = null;
    expect(() => comp.fieldChanges(field)()).not.toThrow();
  });
});

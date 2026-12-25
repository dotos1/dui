/**
 * @fileoverview Regression tests for Batch D6 Item 10 (T3_ts_dui-S13-03): CheckboxGroupField immutable array updates & option.checked uncheck.
 * @zh Batch D6 第 10 项（T3_ts_dui-S13-03）回归测试：验证 `CheckboxGroupField` 数组模式浅拷贝触发 `distinctUntilChanged`、无 `aferChange` 时可取消勾选以及 `afterChange`/`aferChange` 兼容。
 */

import { FormControl } from '@angular/forms';
import { distinctUntilChanged } from 'rxjs/operators';
import { TranslateService } from '@dotos1/dui/translator';
import { CheckboxGroupField } from './checkboxgroup.component';

function createCheckboxGroupField(fieldOverrides: Record<string, unknown>, initialValue: unknown): CheckboxGroupField {
  const translate = { instant: (k: string) => k } as Partial<TranslateService> as TranslateService;
  const comp = new CheckboxGroupField(translate);
  const control = new FormControl(initialValue);
  comp.field = {
    name: 'roles',
    type: 'array',
    formControl: control,
    model: { roles: initialValue },
    ...fieldOverrides,
  };
  return comp;
}

describe('CheckboxGroupField onChange (D6 T3_ts_dui-S13-03)', () => {
  it('negative/positive: array mode emits new array reference through distinctUntilChanged without mutating previous array', () => {
    const initial = ['a'];
    const comp = createCheckboxGroupField({ type: 'array' }, initial);
    const emissions: unknown[] = [];
    const sub = comp.formControl.valueChanges.pipe(distinctUntilChanged()).subscribe((v) => emissions.push(v));

    const optA = { value: 'a', label: 'A', checked: true };
    const optB = { value: 'b', label: 'B', checked: false };

    // Check option B
    comp.onChange(optB, { checked: true });
    expect(initial).toEqual(['a']); // original array NOT mutated in-place
    expect(comp.formControl.value).toEqual(['a', 'b']);
    expect(comp.formControl.value).not.toBe(initial);
    expect(emissions).toEqual([['a', 'b']]);
    expect(comp.model['roles']).toEqual(['a', 'b']);

    // Uncheck option A
    const afterAddRef = comp.formControl.value;
    comp.onChange(optA, { checked: false });
    expect(comp.formControl.value).toEqual(['b']);
    expect(comp.formControl.value).not.toBe(afterAddRef);
    expect(emissions).toEqual([['a', 'b'], ['b']]);
    expect(optA.checked).toBe(false);

    sub.unsubscribe();
  });

  it('negative: option with initial checked=true can be unchecked even when neither afterChange nor aferChange is configured', () => {
    const comp = createCheckboxGroupField({ type: 'array' }, ['opt1']);
    const opt1 = { value: 'opt1', label: 'Option 1', checked: true };

    comp.onChange(opt1, { checked: false });

    expect(opt1.checked).toBe(false);
    expect(comp.formControl.value).toEqual([]);
    expect(comp.formControl.touched).toBe(true);
  });

  it('positive: supports both afterChange (corrected spelling) and legacy aferChange callbacks, plus object mode', () => {
    const afterCalls: Array<{ opt: unknown; comp: CheckboxGroupField }> = [];
    const comp1 = createCheckboxGroupField(
      {
        type: 'object',
        afterChange: (opt: unknown, c: CheckboxGroupField) => afterCalls.push({ opt, comp: c }),
      },
      { k1: true },
    );
    const opt1 = { value: 'k1', label: 'K1', checked: true };

    comp1.onChange(opt1, { checked: false });
    expect(comp1.formControl.value).toEqual({ k1: false });
    expect(opt1.checked).toBe(false);
    expect(afterCalls).toEqual([{ opt: opt1, comp: comp1 }]);

    const legacyCalls: Array<{ opt: unknown; comp: CheckboxGroupField }> = [];
    const comp2 = createCheckboxGroupField(
      {
        type: 'array',
        aferChange: (opt: unknown, c: CheckboxGroupField) => legacyCalls.push({ opt, comp: c }),
      },
      [],
    );
    const opt2 = { value: 'k2', label: 'K2', checked: false };

    comp2.onChange(opt2, { checked: true });
    expect(comp2.formControl.value).toEqual(['k2']);
    expect(opt2.checked).toBe(true);
    expect(legacyCalls).toEqual([{ opt: opt2, comp: comp2 }]);
  });

  it('没有回调时勾选不改写共用的选项对象，换记录后不会残留勾选', () => {
    const comp = createCheckboxGroupField({ type: 'array' }, []);
    const option: { value: string; label: string; checked?: boolean } = { value: 'a', label: 'A' };
    comp.onChange(option, { checked: true });
    expect(comp.formControl.value).toEqual(['a']);
    expect(option.checked).toBeUndefined();
  });

  it('回调里的 this 仍是字段配置', () => {
    let self: unknown;
    const comp = createCheckboxGroupField({ type: 'array', aferChange(this: unknown) { self = this; } }, []);
    comp.onChange({ value: 'a', label: 'A' }, { checked: true });
    expect(self).toBe(comp.field);
  });
});

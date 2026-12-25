/**
 * @fileoverview Regression tests for Batch D6 Item 9 (T3_ts_dui-S13-12): CheckboxField single change emission & labelPosition precedence.
 * @zh Batch D6 第 9 项（T3_ts_dui-S13-12）回归测试：验证 `CheckboxField` 单次点击仅触发一次 `field.change` 且 `labelPosition` 不被默认 `align` 遮蔽。
 */

import { Pipe, PipeTransform } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { TestBed } from '@angular/core/testing';
import { FieldConfig } from '@dotos1/dui/core/form';
import { TranslateService } from '@dotos1/dui/translator';
import { FormAttributes } from '../components/form.attributes';
import { CheckboxField } from './checkbox.component';

@Pipe({ name: 'translate', standalone: false })
class StubTranslatePipe implements PipeTransform {
  transform(value: string): string {
    return value ?? '';
  }
}

describe('CheckboxField template contract (D6 T3_ts_dui-S13-12)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReactiveFormsModule, MatCheckboxModule],
      declarations: [CheckboxField, FormAttributes, StubTranslatePipe],
      providers: [
        { provide: TranslateService, useValue: { instant: (k: string) => k } },
      ],
    }).compileComponents();
  });

  it('negative/positive: single click triggers field.change exactly once with boolean value (not MatCheckboxChange)', () => {
    const fixture = TestBed.createComponent(CheckboxField);
    const comp = fixture.componentInstance;
    const calls: Array<{ field: FieldConfig; val: unknown }> = [];
    const control = new FormControl(false);
    const field: FieldConfig = {
      ...comp.defaultOptions,
      name: 'enabled',
      label: 'Enable',
      formControl: control,
      change: (f: FieldConfig, v: unknown) => {
        calls.push({ field: f, val: v });
      },
    };
    comp.field = field;
    fixture.detectChanges();

    const inputEl = fixture.nativeElement.querySelector('input[type="checkbox"]') as HTMLInputElement;
    expect(inputEl).not.toBeNull();

    inputEl.click();
    fixture.detectChanges();

    expect(control.value).toBe(true);
    expect(control.dirty).toBe(true);
    expect(calls.length).toBe(1);
    expect(calls[0]).toEqual({ field, val: true });

    inputEl.click();
    fixture.detectChanges();

    expect(control.value).toBe(false);
    expect(calls.length).toBe(2);
    expect(calls[1]).toEqual({ field, val: false });

    fixture.destroy();
  });

  it('negative/positive: honors field.labelPosition over default align="start" and maps align="start"/"end" to valid MatCheckbox positions', () => {
    // Case 1: explicit labelPosition: 'before' with default align: 'start' merged in
    const fixture1 = TestBed.createComponent(CheckboxField);
    const comp1 = fixture1.componentInstance;
    comp1.field = {
      ...comp1.defaultOptions,
      name: 'c1',
      label: 'Before Label',
      labelPosition: 'before',
      formControl: new FormControl(false),
    };
    fixture1.detectChanges();
    expect(comp1.checkbox.labelPosition).toBe('before');
    fixture1.destroy();

    // Case 2: default align: 'start' without labelPosition maps to valid 'after' (never invalid 'start')
    const fixture2 = TestBed.createComponent(CheckboxField);
    const comp2 = fixture2.componentInstance;
    comp2.field = {
      ...comp2.defaultOptions,
      name: 'c2',
      label: 'Default Label',
      formControl: new FormControl(false),
    };
    fixture2.detectChanges();
    expect(comp2.checkbox.labelPosition).toBe('after');
    fixture2.destroy();

    // Case 3: align: 'end' without labelPosition maps to 'before'
    const fixture3 = TestBed.createComponent(CheckboxField);
    const comp3 = fixture3.componentInstance;
    comp3.field = {
      ...comp3.defaultOptions,
      name: 'c3',
      label: 'End Align Label',
      align: 'end',
      formControl: new FormControl(false),
    };
    fixture3.detectChanges();
    expect(comp3.checkbox.labelPosition).toBe('before');
    fixture3.destroy();
  });
});

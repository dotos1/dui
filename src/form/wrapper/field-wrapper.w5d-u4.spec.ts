/**
 * @fileoverview Regression tests for ExtFieldWrapper MatFormFieldControl DI provider (Wave 5D Stage 1 Batch dui-u4, Item T3_ts_dui-S15-05).
 * @zh ExtFieldWrapper 的 MatFormFieldControl DI 提供商回归测试（Wave 5D Stage 1 Batch dui-u4，缺陷 T3_ts_dui-S15-05）。
 */

import { CommonModule } from '@angular/common';
import { NO_ERRORS_SCHEMA, Pipe, PipeTransform } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { MatFormFieldControl } from '@angular/material/form-field';
import { ExtFieldWrapper } from './field-wrapper';

@Pipe({ name: 'translate', standalone: false })
class MockTranslatePipe implements PipeTransform {
  transform(value: string): string {
    return value ?? '';
  }
}

describe('ExtFieldWrapper MatFormFieldControl DI provider (Wave 5D dui-u4 / T3_ts_dui-S15-05)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CommonModule],
      declarations: [ExtFieldWrapper, MockTranslatePipe],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  });

  it('resolves MatFormFieldControl token to the ExtFieldWrapper instance without NullInjectorError', () => {
    const fixture = TestBed.createComponent(ExtFieldWrapper);
    const comp = fixture.componentInstance;
    const control = new FormControl('hello');
    comp.field = {
      name: 'demo',
      type: 'input',
      formControl: control,
      __formField__: comp,
      _componentFactory: undefined,
      option: { showError: () => false },
    };
    fixture.detectChanges();

    // 关键回归：此前 useExisting: FieldWrapper 会在此确定性抛出 NullInjectorError: No provider for FieldWrapper
    const resolved = fixture.debugElement.injector.get(MatFormFieldControl);
    expect(resolved).toBe(comp);
    expect(resolved.value).toBe('hello');
    expect(resolved.empty).toBe(false);
    expect(resolved.errorState).toBe(false);
  });

  it('reflects dynamic error state and empty state through the injected MatFormFieldControl contract', () => {
    const fixture = TestBed.createComponent(ExtFieldWrapper);
    const comp = fixture.componentInstance;
    const control = new FormControl('');
    comp.field = {
      name: 'requiredField',
      type: 'input',
      required: true,
      placeholder: 'Enter value',
      formControl: control,
      __formField__: comp,
      _componentFactory: undefined,
      option: { showError: () => true },
    };
    fixture.detectChanges();

    const resolved = fixture.debugElement.injector.get(MatFormFieldControl);
    expect(resolved).toBe(comp);
    expect(resolved.required).toBe(true);
    expect(comp.placeholder).toBe('Enter value');
    expect(resolved.empty).toBe(true);
    expect(resolved.errorState).toBe(true);
  });
});

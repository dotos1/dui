import { FormControl, Validators } from '@angular/forms';
import { FormConfig } from '../../services/form.config';
import { FieldConfigCache } from '../../models';
import { FieldValidationExtension } from './field-validation';

/** 走真的扩展：服务端给录入框下发的是 `regex`（不是 `pattern`） */
function valid(def: Record<string, unknown>, value: unknown): boolean {
  const field = { name: 'code', ...def } as unknown as FieldConfigCache;
  new FieldValidationExtension({} as FormConfig).onPopulate(field);
  const validators = (field as unknown as { _validators: Parameters<typeof Validators.compose>[0] })._validators;
  const control = new FormControl(value);
  const compose = Validators.compose(validators ?? []);
  return !compose || compose(control) === null;
}

describe('录入框：校验表达式 regex', () => {
  for (const xtype of ['text-field', 'textarea-field']) {
    it(`${xtype}：不符合表达式的值不通过`, () => {
      expect(valid({ xtype, regex: 'PO-\\d{3}' }, 'ABC')).toBe(false);
      expect(valid({ xtype, regex: 'PO-\\d{3}' }, 'PO-001')).toBe(true);
    });
  }

  it('整值匹配，分支写法也不会只匹配一半', () => {
    expect(valid({ xtype: 'text-field', regex: 'ab|cd' }, 'abXX')).toBe(false);
    expect(valid({ xtype: 'text-field', regex: '^\\d{2}$' }, '12')).toBe(true);
  });

  it('表达式写坏了：记日志、不校验，表单照常能填', () => {
    const warn = spyOn(console, 'warn');
    expect(valid({ xtype: 'text-field', regex: '([a-z' }, 'ABC')).toBe(true);
    expect(warn).toHaveBeenCalled();
  });

  it('已经写了 pattern 的以 pattern 为准', () => {
    expect(valid({ xtype: 'text-field', pattern: /^\d+$/, regex: '[a-z]+' }, '12')).toBe(true);
    expect(valid({ xtype: 'text-field', pattern: '[a-z]+', regex: '\\d+' }, '12')).toBe(false);
  });

  it('下拉、选择器的值是对象，不套表达式', () => {
    expect(valid({ xtype: 'trigger-field', regex: '\\d+' }, { text: 'x', value: '1' })).toBe(true);
  });
});

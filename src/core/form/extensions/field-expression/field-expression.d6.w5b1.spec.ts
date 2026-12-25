/**
 * @fileoverview Regression tests for Batch D6 Item 3 (T3_ts_dui-S11-07): FieldExpressionExtension try/finally recovery, plus full support for developer-authored string expressions.
 * @zh Batch D6 第 3 项（T3_ts_dui-S11-07）回归测试：验证异常后锁与树校验恢复，以及开发人员写的字符串表达式完整可用。
 */

import { FormControl, FormGroup } from '@angular/forms';
import { Subject } from 'rxjs';
import { FieldConfigCache } from '../../models';
import { FieldExpressionExtension } from './field-expression';
import { evalStringExpression } from './utils';

describe('evalStringExpression（开发人员在元数据里写的显隐、禁用、联动表达式）', () => {
  const args = ['model', 'formState', 'field'];
  const run = (expression: string, ...values: unknown[]): unknown =>
    (evalStringExpression(expression, args) as (...a: unknown[]) => unknown)(...values);

  it('现场库里的真实写法结果不变', () => {
    expect(run("model.meter_type!='Venturi'||model.meter_type!='Orifice'", { meter_type: 'Venturi' })).toBe(true);
    expect(run("model.facility_parameter!='boolean'", { facility_parameter: 'boolean' })).toBe(false);
    expect(run('model.group_type!="1" || model.layer_type=="3d-tiles"', { group_type: '1', layer_type: 'wms' })).toBe(false);
  });

  it('方法调用、箭头函数、模板字符串等完整 JS 写法照常能用', () => {
    expect(run('model.rows.some(r => r.id === 2)', { rows: [{ id: 1 }, { id: 2 }] })).toBe(true);
    expect(run('field.form.get("type").value === "a"', {}, {}, { form: new FormGroup({ type: new FormControl('a') }) })).toBe(true);
    expect(run("model.code.replace('-', '')", { code: 'a-1' })).toBe('a1');
    expect(run('`${model.a}-${model.b}`', { a: 1, b: 2 })).toBe('1-2');
    expect(run('model.day > new Date(2026, 0, 1)', { day: new Date(2026, 0, 2) })).toBe(true);
  });
});

describe('FieldExpressionExtension error recovery (D6 T3_ts_dui-S11-07)', () => {
  it('negative: recovers checkLocked, _hiddenFieldsForCheck, and form._updateTreeValidity when an expression throws', () => {
    const ext = new FieldExpressionExtension();
    const form = new FormGroup({
      a: new FormControl(''),
      b: new FormControl(''),
    });
    const origProtoMethod = Reflect.get(Object.getPrototypeOf(form), '_updateTreeValidity');
    let shouldThrow = true;

    const childA: FieldConfigCache = {
      name: 'a',
      model: { flag: false },
      form,
      formControl: form.get('a'),
      hooks: {},
      expressionProperties: {
        disabled: () => {
          if (shouldThrow) {
            throw new Error('transient expr failure');
          }
          return true;
        },
      },
    };

    const childB: FieldConfigCache = {
      name: 'b',
      model: { flag: true },
      form,
      formControl: form.get('b'),
      hooks: {},
      hideExpression: (m: { flag?: boolean }) => Boolean(m?.flag),
      expressionProperties: {},
    };

    const root: FieldConfigCache = {
      form,
      formControl: form,
      model: { flag: true },
      option: {
        formState: {},
        _hiddenFieldsForCheck: [],
        fieldChanges: new Subject(),
      },
      hooks: {},
      fieldGroup: [childA, childB],
    };
    childA.parent = root;
    childA.option = root.option;
    childB.parent = root;
    childB.option = root.option;
    Reflect.set(childA.formControl, '_fields', [childA]);
    Reflect.set(childB.formControl, '_fields', [childB]);

    ext.onPopulate(root);
    ext.onPopulate(childA);
    ext.onPopulate(childB);
    ext.postPopulate(root);

    // First run throws inside childA expression
    expect(() => root.option.checkExpressions(root)).toThrow(/transient expr failure/);

    // _updateTreeValidity MUST be restored (not stuck on the no-op stub!)
    expect(Object.prototype.hasOwnProperty.call(form, '_updateTreeValidity')).toBe(false);
    expect(Reflect.get(form, '_updateTreeValidity')).toBe(origProtoMethod);
    expect(root.option._hiddenFieldsForCheck).toEqual([]);

    // Subsequent run MUST NOT be deadlocked by checkLocked and MUST evaluate both fields
    shouldThrow = false;
    expect(() => root.option.checkExpressions(root)).not.toThrow();
    expect(childA.disabled).toBe(true);
    expect(childB.hide).toBe(true);
  });

  it('positive: evaluates valid string hideExpression and treats a syntactically broken string expression as false on child field', () => {
    const origConsoleError = console.error;
    console.error = () => undefined;
    try {
      const ext = new FieldExpressionExtension();
      const form = new FormGroup({
        safeField: new FormControl(''),
        blockedField: new FormControl(''),
      });

      const safeField: FieldConfigCache = {
        name: 'safeField',
        model: { secret: true },
        form,
        formControl: form.get('safeField'),
        hooks: {},
        hideExpression: 'model.secret === true',
        expressionProperties: {},
      };

      const blockedField: FieldConfigCache = {
        name: 'blockedField',
        model: { secret: true },
        form,
        formControl: form.get('blockedField'),
        hooks: {},
        hideExpression: 'model.(',
        expressionProperties: {},
      };

      const root: FieldConfigCache = {
        form,
        formControl: form,
        model: { secret: true },
        option: {
          formState: {},
          _hiddenFieldsForCheck: [],
          fieldChanges: new Subject(),
        },
        hooks: {},
        fieldGroup: [safeField, blockedField],
      };
      safeField.parent = root;
      safeField.option = root.option;
      blockedField.parent = root;
      blockedField.option = root.option;
      Reflect.set(safeField.formControl, '_fields', [safeField]);
      Reflect.set(blockedField.formControl, '_fields', [blockedField]);

      ext.onPopulate(root);
      ext.onPopulate(safeField);
      ext.onPopulate(blockedField);
      ext.postPopulate(root);

      expect(() => root.option.checkExpressions(root)).not.toThrow();
      expect(safeField.hide).toBe(true);
      expect(blockedField.hide).toBe(false);
    } finally {
      console.error = origConsoleError;
    }
  });
});

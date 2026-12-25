/**
 * @fileoverview Regression tests for Batch D6 Items 3 & 4 (T3_ts_dui-S11-07, T3_ts_dui-S11-02): FieldExpressionExtension try/finally recovery & safe AST expression evaluator.
 * @zh Batch D6 第 3、4 项（T3_ts_dui-S11-07、T3_ts_dui-S11-02）回归测试：验证异常后锁与树校验恢复以及无 Function 构造器的安全表达式求值器。
 */

import { FormControl, FormGroup } from '@angular/forms';
import { Subject } from 'rxjs';
import { FieldConfigCache } from '../../models';
import { FieldExpressionExtension } from './field-expression';
import { evalStringExpression } from './utils';

describe('evalStringExpression safe AST evaluator (D6 T3_ts_dui-S11-02)', () => {
  const origConsoleError = console.error;

  beforeEach(() => {
    console.error = () => undefined;
  });

  afterEach(() => {
    console.error = origConsoleError;
  });

  it('positive: evaluates declarative boolean, comparison, ternary, arithmetic, safe methods, and FormControl getters', () => {
    const fn1 = evalStringExpression("model.role === 'admin' && !formState.readonly", ['model', 'formState', 'field']);
    expect(typeof fn1).toBe('function');
    expect(fn1?.({ role: 'admin' }, { readonly: false }, {})).toBe(true);
    expect(fn1?.({ role: 'guest' }, { readonly: false }, {})).toBe(false);

    const fn2 = evalStringExpression("model.age >= 18 ? 'adult' : 'minor'", ['model', 'formState', 'field']);
    expect(fn2?.({ age: 20 }, {}, {})).toBe('adult');
    expect(fn2?.({ age: 12 }, {}, {})).toBe('minor');

    const fn3 = evalStringExpression("model.tags?.includes('vip') || model.name?.trim().toLowerCase() === 'alice'", ['model']);
    expect(fn3?.({ tags: ['vip'], name: 'Bob' })).toBe(true);
    expect(fn3?.({ tags: [], name: '  Alice  ' })).toBe(true);
    expect(fn3?.({ tags: [], name: 'Bob' })).toBe(false);

    const fn4 = evalStringExpression('Math.max(Number(model.count), 10) + 5', ['model']);
    expect(fn4?.({ count: '3' })).toBe(15);

    const ctrl = new FormControl('', () => ({ required: true }));
    const fn5 = evalStringExpression('field.formControl.invalid', ['model', 'formState', 'field']);
    expect(fn5?.({}, {}, { formControl: ctrl })).toBe(true);
  });

  it('negative: blocks arbitrary JS execution, global access, prototype escape, and side effects', () => {
    const payloads = [
      'window.alert(1)',
      'document.cookie',
      'localStorage.getItem("access_token")',
      'globalThis.pwned = true',
      "Function('return 1')()",
      "eval('1 + 1')",
      "this.constructor.constructor('return 1')()",
      '(() => 1)()',
      '(function(){ return 1; })()',
      'model.name = "hacked"',
      'new Date()',
      '`${model.name}`',
      'model.constructor',
      'model.__proto__',
    ];

    for (const payload of payloads) {
      const compiled = evalStringExpression(payload, ['model', 'formState', 'field']);
      expect(compiled).toBeUndefined();
    }

    // Dynamic bracket lookup for blocked prototype properties must return undefined at runtime
    const dynProto = evalStringExpression("model['con' + 'structor']", ['model']);
    expect(dynProto?.({})).toBeUndefined();
    const dynProto2 = evalStringExpression("model['__pro' + 'to__']", ['model']);
    expect(dynProto2?.({})).toBeUndefined();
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

  it('positive: evaluates valid string hideExpression and safely handles blocked string expression on child field', () => {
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
        hideExpression: 'window.alert(1)',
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

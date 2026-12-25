/**
 * @fileoverview Regression tests for Wave 5D dui-u3 S13-05: FormComponent.changeModel prototype-pollution key filtering.
 * @zh Wave 5D dui-u3 S13-05 回归测试：验证 `FormComponent.changeModel` 在 `autoClear` 嵌套路径删除时拦截 `__proto__`/`constructor`/`prototype` 防止原型篡改。
 */

import { ChangeDetectorRef, NgZone } from '@angular/core';
import { FormControl } from '@angular/forms';
import { FieldConfig, FormBuilder, FormConfig } from '@dotos1/dui/core/form';
import { Load, Submit } from '../action/index';
import { FormComponent } from './form.component';

function createFormComponent(model: Record<string, unknown>): FormComponent {
  const formConfig = new FormConfig();
  const builder = {} as Partial<FormBuilder> as FormBuilder;
  const ngZone = {} as Partial<NgZone> as NgZone;
  const cdr: Partial<ChangeDetectorRef> = {
    detectChanges(): void {},
    markForCheck(): void {},
  };
  const load = {} as Partial<Load> as Load;
  const submit = {} as Partial<Submit> as Submit;

  const comp = new FormComponent(builder, formConfig, ngZone, cdr as ChangeDetectorRef, load, submit);
  comp.model = model;
  return comp;
}

describe('FormComponent.changeModel prototype-pollution guard (W5D dui-u3 S13-05)', () => {
  const protoProbeKey = '__w5dU3ProtoSentinel__';

  beforeEach(() => {
    Object.defineProperty(Object.prototype, protoProbeKey, {
      value: 'intact',
      writable: true,
      configurable: true,
      enumerable: false,
    });
  });

  afterEach(() => {
    delete (Object.prototype as Record<string, unknown>)[protoProbeKey];
  });

  it('positive: autoClear 正常删除顶层字段与合法嵌套路径属性', () => {
    const model: Record<string, unknown> = {
      title: 'hello',
      user: {
        profile: {
          nickname: 'alice',
          age: 30,
        },
      },
    };
    const comp = createFormComponent(model);
    const control = new FormControl(null);
    const field: FieldConfig = {
      name: 'user.profile.nickname',
      autoClear: true,
      formControl: control,
    };

    comp.changeModel({ name: 'user.profile.nickname', value: null, field });
    const userObj = model['user'] as Record<string, Record<string, unknown>>;
    expect('nickname' in userObj['profile']).toBe(false);
    expect(userObj['profile']['age']).toBe(30);

    comp.changeModel({ name: 'title', value: undefined, field });
    expect('title' in model).toBe(false);
  });

  it('negative: 拦截 __proto__/constructor/prototype 路径，禁止删除 Object.prototype 上的属性', () => {
    const model: Record<string, unknown> = {
      user: { name: 'bob' },
    };
    const comp = createFormComponent(model);
    const control = new FormControl(null);
    const field: FieldConfig = {
      autoClear: true,
      formControl: control,
    };

    const maliciousPaths = [
      `__proto__.${protoProbeKey}`,
      `constructor.prototype.${protoProbeKey}`,
      `user.__proto__.${protoProbeKey}`,
      `user.constructor.prototype.${protoProbeKey}`,
      '__proto__.toString',
      'constructor.prototype.valueOf',
    ];

    for (const path of maliciousPaths) {
      expect(() => comp.changeModel({ name: path, value: null, field })).not.toThrow();
    }

    expect((Object.prototype as Record<string, unknown>)[protoProbeKey]).toBe('intact');
    expect(typeof Object.prototype.toString).toBe('function');
    expect(typeof Object.prototype.valueOf).toBe('function');
  });

  it('negative: 中间路径缺失或为原始值时安全跳过不抛异常', () => {
    const model: Record<string, unknown> = {
      scalar: 42,
    };
    const comp = createFormComponent(model);
    const control = new FormControl(null);
    const field: FieldConfig = {
      autoClear: true,
      formControl: control,
    };

    expect(() => comp.changeModel({ name: 'missing.nested.key', value: null, field })).not.toThrow();
    expect(() => comp.changeModel({ name: 'scalar.nested.key', value: null, field })).not.toThrow();
    expect(model['scalar']).toBe(42);
  });
});

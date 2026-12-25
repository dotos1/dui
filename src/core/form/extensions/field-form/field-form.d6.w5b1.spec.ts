/**
 * @fileoverview Regression tests for Batch D6 Item 5 (T3_ts_dui-S11-08): FieldFormExtension stateless root detection after build failure.
 * @zh Batch D6 第 5 项（T3_ts_dui-S11-08）回归测试：验证单例 `FieldFormExtension` 在表单构建异常后不会污染后续表单校验器与禁用态。
 */

import { FormGroup, Validators } from '@angular/forms';
import { FieldConfigCache } from '../../models';
import { FieldFormExtension } from './field-form';

function makeFieldTree(
  form: FormGroup,
  model: Record<string, unknown>,
  children: FieldConfigCache[],
): FieldConfigCache {
  const root: FieldConfigCache = {
    form,
    model,
    fieldGroup: children,
    _validators: [],
    _asyncValidators: [],
  };
  for (const child of children) {
    child.parent = root;
    child.model = model;
    child.modelOptions = child.modelOptions || {};
    child._validators = child._validators || [];
    child._asyncValidators = child._asyncValidators || [];
  }
  return root;
}

describe('FieldFormExtension singleton resilience (D6 T3_ts_dui-S11-08)', () => {
  it('negative: a mid-build exception in Form A does not break validators or disabled state on subsequent Form B', () => {
    // Shared singleton instance (just like FormConfig.extensions['field-form'])
    const ext = new FieldFormExtension();

    // Form A enters prePopulate/onPopulate and throws BEFORE root postPopulate
    const formA = new FormGroup({});
    const rootA = makeFieldTree(formA, {}, [
      { name: 'broken', _validators: [Validators.required], _asyncValidators: [] },
    ]);
    ext.prePopulate(rootA);
    ext.onPopulate(rootA);
    // Simulate build throwing midway before postPopulate(rootA) is ever reached

    // Form B builds afterward using the SAME singleton extension
    const formB = new FormGroup({});
    const childName: FieldConfigCache = {
      name: 'username',
      _validators: [Validators.required],
      _asyncValidators: [],
    };
    const childLocked: FieldConfigCache = {
      name: 'locked',
      disabled: true,
      _validators: [],
      _asyncValidators: [],
    };
    const rootB = makeFieldTree(formB, { username: '', locked: 'v' }, [childName, childLocked]);

    ext.prePopulate(rootB);
    ext.onPopulate(rootB);
    for (const child of rootB.fieldGroup) {
      ext.prePopulate(child);
      ext.onPopulate(child);
      ext.postPopulate(child);
    }
    ext.postPopulate(rootB);

    // Validators and disabled state on Form B MUST be attached and active
    expect(childName.formControl.validator).not.toBeNull();
    expect(childName.formControl.invalid).toBe(true);
    expect(childName.formControl.errors).toEqual({ required: true });
    expect(childLocked.formControl.disabled).toBe(true);
  });

  it('positive: attaches validators on normal root build and on dynamic subtree rebuild', () => {
    const ext = new FieldFormExtension();
    const form = new FormGroup({});
    const initialChild: FieldConfigCache = {
      name: 'email',
      _validators: [Validators.required],
      _asyncValidators: [],
    };
    const root = makeFieldTree(form, { email: 'a@b.com' }, [initialChild]);

    ext.prePopulate(root);
    ext.onPopulate(root);
    ext.prePopulate(initialChild);
    ext.onPopulate(initialChild);
    ext.postPopulate(initialChild);
    ext.postPopulate(root);

    expect(initialChild.formControl.valid).toBe(true);
    initialChild.formControl.setValue('');
    expect(initialChild.formControl.invalid).toBe(true);

    // Simulate dynamic subtree addition after root is already built
    const addedChild: FieldConfigCache = {
      name: 'phone',
      parent: root,
      model: root.model,
      modelOptions: {},
      _validators: [Validators.required],
      _asyncValidators: [],
    };
    root.fieldGroup.push(addedChild);
    ext.prePopulate(addedChild);
    ext.onPopulate(addedChild);
    ext.postPopulate(addedChild);

    expect(addedChild.formControl.validator).not.toBeNull();
    expect(addedChild.formControl.invalid).toBe(true);
  });

  it('同一 FormGroup 重建时，新增字段在整棵树建完后才统一校验（不在中途逐个触发）', () => {
    const ext = new FieldFormExtension();
    const form = new FormGroup({});
    const child = (name: string): FieldConfigCache => ({ name, _validators: [Validators.required], _asyncValidators: [] });
    const build = (field: FieldConfigCache): void => {
      ext.prePopulate(field);
      ext.onPopulate(field);
      (field.fieldGroup || []).forEach(build);
      ext.postPopulate(field);
    };
    build(makeFieldTree(form, {}, [child('a')]));

    const seen: string[] = [];
    form.valueChanges.subscribe(() => seen.push(Object.keys(form.controls).join(',')));
    build(makeFieldTree(form, {}, [child('a'), child('b'), child('c')]));

    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((names) => names === 'a,b,c')).toBe(true);
    expect(form.get('c').errors).toEqual({ required: true });
  });

  it('根表单的校验器被清掉后，动态新增的字段仍能挂上校验', () => {
    const ext = new FieldFormExtension();
    const form = new FormGroup({});
    const root = makeFieldTree(form, {}, []);
    ext.prePopulate(root);
    ext.onPopulate(root);
    ext.postPopulate(root);
    form.clearValidators();

    const added: FieldConfigCache = { name: 'x', parent: root, model: {}, modelOptions: {}, _validators: [Validators.required], _asyncValidators: [] };
    ext.prePopulate(added);
    ext.onPopulate(added);
    ext.postPopulate(added);
    expect(added.formControl.errors).toEqual({ required: true });
  });
});

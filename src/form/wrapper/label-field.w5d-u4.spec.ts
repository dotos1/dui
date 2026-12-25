/**
 * @fileoverview Regression tests for LabelWrapperField.errorState (Wave 5D Stage 1 Batch dui-u4, Item T3_ts_dui-S15-04).
 * @zh LabelWrapperField.errorState 空指针防护回归测试（Wave 5D Stage 1 Batch dui-u4，缺陷 T3_ts_dui-S15-04）。
 */

import { Subject } from 'rxjs';
import { FieldConfig, FieldType } from '@dotos1/dui/core/form';
import { LabelWrapperField } from './label-field';

interface LabelWrapperHarness {
  field?: FieldConfig;
  _errorState: boolean;
  stateChanges: Subject<void>;
  readonly errorState: boolean;
}

function createHarness(field?: FieldConfig): LabelWrapperHarness {
  const instance: LabelWrapperHarness = Object.create(LabelWrapperField.prototype);
  instance.field = field;
  instance._errorState = false;
  instance.stateChanges = new Subject<void>();
  return instance;
}

describe('LabelWrapperField.errorState (Wave 5D dui-u4 / T3_ts_dui-S15-04)', () => {
  it('delegates to inherited this.option.showError(this) and emits stateChanges when error state transitions', () => {
    let showErrorFlag = true;
    const calls: unknown[] = [];
    const field: FieldConfig = {
      name: 'username',
      option: {
        showError: (ctrl: FieldType) => {
          calls.push(ctrl);
          return showErrorFlag;
        },
      },
    };
    const wrapper = createHarness(field);
    let changeCount = 0;
    wrapper.stateChanges.subscribe(() => {
      changeCount += 1;
    });

    expect(wrapper.errorState).toBe(true);
    expect(calls.length).toBe(1);
    expect(calls[0]).toBe(wrapper);
    expect(changeCount).toBe(1);

    // 重复读取同状态不应重复触发 stateChanges
    expect(wrapper.errorState).toBe(true);
    expect(changeCount).toBe(1);

    // 错误状态恢复为 false 时应触发 stateChanges
    showErrorFlag = false;
    expect(wrapper.errorState).toBe(false);
    expect(changeCount).toBe(2);
  });

  it('safely returns false without throwing when field, option, or showError is missing', () => {
    const noField = createHarness(undefined);
    expect(() => noField.errorState).not.toThrow();
    expect(noField.errorState).toBe(false);

    const noOption = createHarness({ name: 'email' });
    expect(() => noOption.errorState).not.toThrow();
    expect(noOption.errorState).toBe(false);

    const noShowError = createHarness({ name: 'phone', option: {} });
    expect(() => noShowError.errorState).not.toThrow();
    expect(noShowError.errorState).toBe(false);

    // 确认冗余未初始化属性 options 已被移除
    expect('options' in noOption).toBe(false);
  });
});

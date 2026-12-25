/**
 * @fileoverview Regression tests for Wave 5D dui-u3 S13-13: MatCheckGroup private API removal, set selected preservation & reset(null) uncheck.
 * @zh Wave 5D dui-u3 S13-13 回归测试：验证 `MatCheckGroup` 移除已废弃私有 API `_onLabelTextChange`、`set selected` 不自清空，且 `writeValue(null)` 可正确取消全部勾选。
 */

import { ChangeDetectorRef, QueryList } from '@angular/core';
import { MatCheckbox } from '@angular/material/checkbox';
import { TranslateService } from '@dotos1/dui/translator';
import { MatCheckGroup } from './checkboxgroup.exp';

interface FakeMatCheckbox {
  value: string;
  checked: boolean;
  disabled: boolean;
  required: boolean;
  labelPosition: 'before' | 'after';
  name: string | null;
}

function createFakeCheckbox(value: string, checked = false): MatCheckbox {
  // 刻意不定义已移除的私有方法 _onLabelTextChange，模拟 Angular Material 22 严格接口
  const fake: FakeMatCheckbox = {
    value,
    checked,
    disabled: false,
    required: false,
    labelPosition: 'after',
    name: null,
  };
  return fake as Partial<MatCheckbox> as MatCheckbox;
}

function createCheckGroup(checks: MatCheckbox[]): {
  group: MatCheckGroup;
  markForCheckCount: () => number;
} {
  let markCount = 0;
  const translate = { instant: (k: string) => k } as Partial<TranslateService> as TranslateService;
  const cdr: Partial<ChangeDetectorRef> = {
    markForCheck(): void {
      markCount++;
    },
    detectChanges(): void {},
  };

  const group = new MatCheckGroup(translate, cdr as ChangeDetectorRef);
  const queryList = new QueryList<MatCheckbox>();
  queryList.reset(checks);
  group._checks = queryList;
  group.ngAfterContentInit();
  return {
    group,
    markForCheckCount: () => markCount,
  };
}

describe('MatCheckGroup fixes (W5D dui-u3 S13-13)', () => {
  it('negative: 子 MatCheckbox 无 _onLabelTextChange 时，设置 disabled/required/labelPosition 不抛 TypeError 并正确同步属性', () => {
    const checkA = createFakeCheckbox('a');
    const checkB = createFakeCheckbox('b');
    const { group, markForCheckCount } = createCheckGroup([checkA, checkB]);

    expect(() => {
      group.disabled = true;
      group.required = true;
      group.labelPosition = 'before';
    }).not.toThrow();

    expect(checkA.disabled).toBe(true);
    expect(checkB.disabled).toBe(true);
    expect(checkA.required).toBe(true);
    expect(checkB.required).toBe(true);
    expect(checkA.labelPosition).toBe('before');
    expect(checkB.labelPosition).toBe('before');
    expect(markForCheckCount()).toBe(3);
  });

  it('negative: 设置 selected 不会自清空，正确提取 value 数组并同步子复选框勾选状态', () => {
    const checkA = createFakeCheckbox('a', false);
    const checkB = createFakeCheckbox('b', true);
    const checkC = createFakeCheckbox('c', false);
    const { group } = createCheckGroup([checkA, checkB, checkC]);

    group.selected = [checkA, checkC];

    expect(group.value).toEqual(['a', 'c']);
    expect(group.selected).toEqual([checkA, checkC]);
    expect(checkA.checked).toBe(true);
    expect(checkB.checked).toBe(false);
    expect(checkC.checked).toBe(true);
  });

  it('negative: writeValue(null) 与 value=null 重置表单时取消全部已勾选复选框', () => {
    const checkA = createFakeCheckbox('a', false);
    const checkB = createFakeCheckbox('b', false);
    const checkC = createFakeCheckbox('c', false);
    const { group } = createCheckGroup([checkA, checkB, checkC]);

    group.writeValue(['a', 'b']);
    expect(checkA.checked).toBe(true);
    expect(checkB.checked).toBe(true);
    expect(checkC.checked).toBe(false);
    expect(group.selected).toEqual([checkA, checkB]);

    // 重置为 null 必须清空所有勾选
    group.writeValue(null);
    expect(checkA.checked).toBe(false);
    expect(checkB.checked).toBe(false);
    expect(checkC.checked).toBe(false);
    expect(group.selected).toEqual([]);
  });

  it('positive: writeValue 切换选中集合与 selected=null 行为正确', () => {
    const checkA = createFakeCheckbox('a');
    const checkB = createFakeCheckbox('b');
    const { group } = createCheckGroup([checkA, checkB]);

    group.writeValue(['b']);
    expect(checkA.checked).toBe(false);
    expect(checkB.checked).toBe(true);

    group.selected = null;
    expect(group.value).toBeNull();
    expect(checkA.checked).toBe(false);
    expect(checkB.checked).toBe(false);
  });
});

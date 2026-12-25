/**
 * @fileoverview Regression tests for TriggerField._selectAndClose (Wave 5B-1 Batch D7, Item T3_ts_dui-S15-03).
 * @zh TriggerField._selectAndClose 回归测试（Wave 5B-1 Batch D7，缺陷 T3_ts_dui-S15-03）。
 */

import { EventEmitter } from '@angular/core';
import { FormControl } from '@angular/forms';
import { TriggerField } from './trigger.field';

interface TriggerFieldHarness {
  field: Record<string, unknown>;
  _selected: string | null;
  opened: boolean;
  value: unknown;
  selectedChanged: EventEmitter<unknown>;
  closedStream: EventEmitter<unknown>;
  _mapInput: { focus: jasmine.Spy; ngDoCheck: jasmine.Spy };
  _selectAndClose(val: unknown): void;
  close(): void;
}

function makeTriggerHarness(changeSpy: jasmine.Spy): {
  comp: TriggerFieldHarness;
  control: FormControl<unknown>;
} {
  const control = new FormControl<unknown>(null);
  const comp: TriggerFieldHarness = Object.create(TriggerField.prototype);
  comp.opened = true;
  comp._selected = null;
  comp.selectedChanged = new EventEmitter<unknown>();
  comp.closedStream = new EventEmitter<unknown>();
  comp._mapInput = {
    focus: jasmine.createSpy('focus'),
    ngDoCheck: jasmine.createSpy('ngDoCheck'),
  };
  comp.field = {
    name: 'export_table',
    formControl: control,
    change: changeSpy,
  };
  return { comp, control };
}

describe('TriggerField._selectAndClose (Wave 5B-1 D7 / T3_ts_dui-S15-03)', () => {
  it('invokes field.change exactly once with (field, value) contract — never with TriggerField instance', () => {
    const changeSpy = jasmine.createSpy('change');
    const { comp, control } = makeTriggerHarness(changeSpy);
    const selectedPayload = { text: 'Users Table', value: 'sys_users' };

    comp._selectAndClose(selectedPayload);

    expect(changeSpy).toHaveBeenCalledTimes(1);
    expect(changeSpy).toHaveBeenCalledWith(comp.field, selectedPayload);
    expect(changeSpy.calls.mostRecent().args[0]).not.toBe(comp);
    expect(comp.field['inputValue']).toBe('Users Table');
    expect(control.value).toEqual(selectedPayload);
    expect(comp._mapInput.focus).toHaveBeenCalledTimes(1);
    expect(comp._mapInput.ngDoCheck).toHaveBeenCalledTimes(1);
    expect(comp.opened).toBe(false);
  });

  it('does not invoke field.change when selecting the same value again', () => {
    const changeSpy = jasmine.createSpy('change');
    const { comp } = makeTriggerHarness(changeSpy);

    comp._selectAndClose('item_1');
    expect(changeSpy).toHaveBeenCalledTimes(1);
    expect(changeSpy).toHaveBeenCalledWith(comp.field, 'item_1');

    changeSpy.calls.reset();
    comp.opened = true;
    comp._selectAndClose('item_1');
    expect(changeSpy).not.toHaveBeenCalled();
    expect(comp.opened).toBe(false);
  });
});

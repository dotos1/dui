/**
 * @fileoverview Regression tests for DateFieldComponent & template (Wave 5B-1 Batch D7, Items T3_ts_dui-S13-09 & T3_ts_dui-S13-10).
 * @zh DateFieldComponent 与模板回归测试（Wave 5B-1 Batch D7，缺陷 T3_ts_dui-S13-09、T3_ts_dui-S13-10）。
 */

import * as fs from 'fs';
import * as path from 'path';
import { EventEmitter } from '@angular/core';
import { FormControl } from '@angular/forms';
import { Subject, Subscription } from 'rxjs';
import { DateFieldComponent } from './datefield.component';

interface MockDateAdapter {
  deserialize: (v: unknown) => Date | null;
  isValid: (d: Date) => boolean;
  getValidDateOrNull: (d: Date | null) => Date | null;
  sameDatetime: (a: Date | null, b: Date | null) => boolean;
  format: (d: Date, displayFormat: string) => string;
}

interface MockDatetimepicker {
  type: 'date' | 'datetime' | 'time' | 'month';
  disabled: boolean;
  open: jasmine.Spy;
  _registerInput: jasmine.Spy;
  selectedChanged: EventEmitter<Date>;
  _disabledChange: Subject<boolean>;
  _datepickerInput?: { _disabledChange: Subject<boolean> };
}

interface DateFieldHarness {
  field: Record<string, unknown>;
  type: string;
  disabled: boolean;
  value: Date | null;
  datetimepicker?: MockDatetimepicker;
  _dateAdapter: MockDateAdapter;
  _dateFormats: {
    parse: { dateInput: string; monthInput: string; timeInput: string; datetimeInput: string };
    display: { dateInput: string; monthInput: string; timeInput: string; datetimeInput: string };
  };
  _intl: { changes: Subject<void> };
  _changeDetectorRef: { markForCheck: jasmine.Spy };
  _stateChanges: Subscription;
  _datepickerSubscription: Subscription;
  _valueChange: EventEmitter<Date | null>;
  _disabledChange: EventEmitter<boolean>;
  dateInput: EventEmitter<unknown>;
  dateChange: EventEmitter<unknown>;
  _cvaOnChange: jasmine.Spy;
  _onTouched: jasmine.Spy;
  ngAfterContentInit(): void;
  ngAfterViewInit(): void;
  _open(event: Event): void;
  change(v: unknown): void;
  getDisplayFormat(): string;
}

function makeAdapter(): MockDateAdapter {
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    deserialize: (v: unknown) => {
      if (v instanceof Date) return v;
      if (typeof v === 'string' && v.trim()) return new Date(v);
      return null;
    },
    isValid: (d: Date) => d instanceof Date && !Number.isNaN(d.getTime()),
    getValidDateOrNull: (d: Date | null) => (d instanceof Date && !Number.isNaN(d.getTime()) ? d : null),
    sameDatetime: (a: Date | null, b: Date | null) => (a ? a.getTime() : null) === (b ? b.getTime() : null),
    format: (d: Date, fmt: string) => {
      const y = d.getFullYear();
      const m = pad(d.getMonth() + 1);
      const day = pad(d.getDate());
      const hh = pad(d.getHours());
      const mm = pad(d.getMinutes());
      if (fmt === 'YYYY/MM/DD LT') return `${y}/${m}/${day} ${hh}:${mm}`;
      if (fmt === 'LT') return `${hh}:${mm}`;
      if (fmt === 'YYYY-MM-DD HH:mm:ss') return `${y}-${m}-${day} ${hh}:${mm}:${pad(d.getSeconds())}`;
      if (fmt === 'YYYY-MM-DD') return `${y}-${m}-${day}`;
      return `${y}/${m}/${day}`;
    },
  };
}

function createDateFieldHarness(
  pickerType: 'date' | 'datetime' | 'time' | 'month' = 'date',
  withPicker = true,
): { comp: DateFieldHarness; control: FormControl<Date | null>; picker: MockDatetimepicker } {
  const control = new FormControl<Date | null>(null);
  const picker: MockDatetimepicker = {
    type: pickerType,
    disabled: false,
    open: jasmine.createSpy('open'),
    _registerInput: jasmine.createSpy('_registerInput'),
    selectedChanged: new EventEmitter<Date>(),
    _disabledChange: new Subject<boolean>(),
    _datepickerInput: { _disabledChange: new Subject<boolean>() },
  };
  const comp: DateFieldHarness = Object.create(DateFieldComponent.prototype);
  comp.type = pickerType;
  comp.field = { formControl: control, type: pickerType };
  comp.datetimepicker = withPicker ? picker : undefined;
  comp._dateAdapter = makeAdapter();
  comp._dateFormats = {
    parse: {
      dateInput: 'YYYY-MM-DD',
      monthInput: 'YYYY MMMM',
      timeInput: 'LT',
      datetimeInput: 'L LT',
    },
    display: {
      dateInput: 'YYYY/MM/DD',
      monthInput: 'YYYY MMMM',
      datetimeInput: 'YYYY/MM/DD LT',
      timeInput: 'LT',
    },
  };
  comp._intl = { changes: new Subject<void>() };
  comp._changeDetectorRef = { markForCheck: jasmine.createSpy('markForCheck') };
  comp._stateChanges = Subscription.EMPTY;
  comp._datepickerSubscription = Subscription.EMPTY;
  comp._valueChange = new EventEmitter<Date | null>();
  comp._disabledChange = new EventEmitter<boolean>();
  comp.dateInput = new EventEmitter<unknown>();
  comp.dateChange = new EventEmitter<unknown>();
  comp._cvaOnChange = jasmine.createSpy('_cvaOnChange');
  comp._onTouched = jasmine.createSpy('_onTouched');
  return { comp, control, picker };
}

describe('DateFieldComponent template (Wave 5B-1 D7 / T3_ts_dui-S13-09)', () => {
  const html = fs.readFileSync(path.join(__dirname, 'datefield.component.html'), 'utf8');

  it('has only one [readonly] binding preserving phone readonly protection', () => {
    const readonlyMatches = html.match(/\[readonly\]="[^"]*"/g) ?? [];
    expect(readonlyMatches).toEqual(['[readonly]="field.readonly || phone"']);
  });

  it('binds (click)="_open($event)" on both prefix button and suffix arrow without invalid static matDatetimepicker', () => {
    expect(html).not.toContain('matDatetimepicker="datetimePicker"');
    const prefixSection = html.slice(html.indexOf('#matPrefix'), html.indexOf('#matSuffix'));
    const suffixSection = html.slice(html.indexOf('#matSuffix'));
    expect(prefixSection).toContain('(click)="_open($event)"');
    expect(suffixSection).toContain('(click)="_open($event)"');
  });

  it('_open opens picker when enabled and blocks when disabled or readonly', () => {
    const { comp, picker } = createDateFieldHarness('date', true);
    const ev = new MouseEvent('click');
    const stopSpy = spyOn(ev, 'stopPropagation');

    comp._open(ev);
    expect(stopSpy).toHaveBeenCalledTimes(1);
    expect(picker.open).toHaveBeenCalledTimes(1);

    picker.open.calls.reset();
    comp.field['readonly'] = true;
    comp._open(ev);
    expect(picker.open).not.toHaveBeenCalled();

    comp.field['readonly'] = false;
    picker.disabled = true;
    comp._open(ev);
    expect(picker.open).not.toHaveBeenCalled();
  });
});

describe('DateFieldComponent lifecycle & change (Wave 5B-1 D7 / T3_ts_dui-S13-10)', () => {
  it('returns false for disabled without crashing when datetimepicker ViewChild is not yet initialized', () => {
    const { comp } = createDateFieldHarness('date', false);
    expect(() => comp.disabled).not.toThrow();
    expect(comp.disabled).toBe(false);
  });

  it('ngAfterContentInit & ngAfterViewInit watch disabled state changes without duplicate _registerInput call', () => {
    const { comp, picker } = createDateFieldHarness('date', true);
    comp.ngAfterContentInit();
    expect(picker._registerInput).not.toHaveBeenCalled();

    picker._disabledChange.next(true);
    expect(comp._changeDetectorRef.markForCheck).toHaveBeenCalledTimes(1);

    comp.ngAfterViewInit();
    picker._datepickerInput?._disabledChange.next(true);
    expect(comp._changeDetectorRef.markForCheck).toHaveBeenCalledTimes(2);
  });

  it('选一次日期 valueChanges 只发一次', () => {
    const { comp, control, picker } = createDateFieldHarness('date', true);
    comp.ngAfterContentInit();
    const seen: unknown[] = [];
    control.valueChanges.subscribe((v) => seen.push(v));
    const dt = new Date(2026, 4, 10);
    comp.change(dt); // 模板绑定
    picker.selectedChanged.emit(dt);
    expect(seen).toEqual([dt]);
    expect(comp._onTouched).toHaveBeenCalled();
  });

  it('formats datetime and time via DateAdapter without truncating time, and handles null/invalid safely', () => {
    const dt = new Date(2026, 4, 10, 14, 35, 0);
    const changeSpy = jasmine.createSpy('change');

    const datetimeCase = createDateFieldHarness('datetime', true);
    datetimeCase.comp.field['change'] = changeSpy;
    datetimeCase.comp.change(dt);
    expect(datetimeCase.comp.field['inputValue']).toBe('2026/05/10 14:35');
    expect(changeSpy).toHaveBeenCalledWith(datetimeCase.comp.field, '2026-05-10 14:35:00');

    changeSpy.calls.reset();
    const timeCase = createDateFieldHarness('time', true);
    timeCase.comp.field['change'] = changeSpy;
    timeCase.comp.change(dt);
    expect(timeCase.comp.field['inputValue']).toBe('14:35');
    expect(changeSpy).toHaveBeenCalledWith(timeCase.comp.field, '2026-05-10 14:35:00');

    // 纯日期：显示格式是 YYYY/MM/DD，回调仍是 YYYY-MM-DD
    changeSpy.calls.reset();
    const dateCase = createDateFieldHarness('date', true);
    dateCase.comp.field['change'] = changeSpy;
    dateCase.comp.change(dt);
    expect(dateCase.comp.field['inputValue']).toBe('2026/05/10');
    expect(changeSpy).toHaveBeenCalledWith(dateCase.comp.field, '2026-05-10');

    // Negative: null / invalid values do not crash or fire field.change
    changeSpy.calls.reset();
    expect(() => datetimeCase.comp.change(null)).not.toThrow();
    expect(datetimeCase.comp.field['inputValue']).toBe('');
    expect(changeSpy).not.toHaveBeenCalled();

    expect(() => datetimeCase.comp.change(new Date('not-a-date'))).not.toThrow();
    expect(changeSpy).not.toHaveBeenCalled();
  });
});

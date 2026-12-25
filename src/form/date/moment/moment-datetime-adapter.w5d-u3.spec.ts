/**
 * @fileoverview Regression tests for Wave 5D dui-u3 S13-15: MomentDatetimeAdapter.createDatetime local wall-clock semantics and optional options safety.
 * @zh Wave 5D dui-u3 S13-15 回归测试：验证 `MomentDatetimeAdapter` 按本地时刻构造、保留 locale，并安全处理 `@Optional()` 注入为 null/undefined。
 */

import { TestBed } from '@angular/core/testing';
import { DateAdapter, MAT_DATE_LOCALE } from '@angular/material/core';
import {
  MAT_MOMENT_DATE_ADAPTER_OPTIONS,
  MatMomentDateAdapterOptions,
  MomentDateAdapter,
} from '@angular/material-moment-adapter';
import { Moment } from 'moment';
import { MomentDatetimeAdapter } from './moment-datetime-adapter';

function createMomentDelegate(
  locale: string,
  options?: MatMomentDateAdapterOptions,
): DateAdapter<Moment> {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      { provide: MAT_DATE_LOCALE, useValue: locale },
      ...(options ? [{ provide: MAT_MOMENT_DATE_ADAPTER_OPTIONS, useValue: options }] : []),
      { provide: DateAdapter, useClass: MomentDateAdapter },
    ],
  });
  return TestBed.inject(DateAdapter) as DateAdapter<Moment>;
}

describe('MomentDatetimeAdapter local time & optional options (W5D dui-u3 S13-15)', () => {
  it('positive: useUtc=true 时选取的仍是本地时刻，提交再回显不偏移', () => {
    const delegate = createMomentDelegate('zh-cn', { useUtc: true });
    const adapter = new MomentDatetimeAdapter('zh-cn', { useUtc: true }, delegate);

    const dt = adapter.createDatetime(2026, 11, 26, 23, 59);

    expect(dt.isUTC()).toBe(false);
    expect(dt.locale()).toBe('zh-cn');
    // 分享到期日的用法：选取 → toISOString 提交 → 按本地时间回显
    const submitted = dt.toISOString();
    expect(submitted).toBe(new Date(2026, 11, 26, 23, 59).toISOString());
    const shown = new Date(submitted);
    expect([shown.getMonth(), shown.getDate(), shown.getHours()]).toEqual([11, 26, 23]);
  });

  it('positive: useUtc=false 时 createDatetime 返回本地时区 Moment 并保留 locale', () => {
    const delegate = createMomentDelegate('en', { useUtc: false });
    const adapter = new MomentDatetimeAdapter('en', { useUtc: false }, delegate);

    const dt = adapter.createDatetime(2026, 5, 10, 8, 15);

    expect(dt.isUTC()).toBe(false);
    expect(dt.year()).toBe(2026);
    expect(dt.month()).toBe(5);
    expect(dt.date()).toBe(10);
    expect(dt.hour()).toBe(8);
    expect(dt.minute()).toBe(15);
    expect(dt.locale()).toBe('en');
  });

  it('negative: @Optional() matMomentAdapterOptions 为 null 或 undefined 时不抛 TypeError 并默认 useUtc=false', () => {
    const delegate = createMomentDelegate('en');

    expect(() => new MomentDatetimeAdapter('en', null, delegate)).not.toThrow();
    expect(() => new MomentDatetimeAdapter('en', undefined, delegate)).not.toThrow();

    const adapter = new MomentDatetimeAdapter('en', undefined, delegate);
    const dt = adapter.createDatetime(2026, 0, 15, 9, 0);
    expect(dt.isUTC()).toBe(false);
    expect(dt.hour()).toBe(9);
  });

  it('negative: 非法月/日/时/分与越界日期参数抛出异常', () => {
    const delegate = createMomentDelegate('en', { useUtc: true });
    const adapter = new MomentDatetimeAdapter('en', { useUtc: true }, delegate);

    expect(() => adapter.createDatetime(2026, 12, 1, 0, 0)).toThrow('Invalid month index');
    expect(() => adapter.createDatetime(2026, 0, 0, 0, 0)).toThrow('Invalid date');
    expect(() => adapter.createDatetime(2026, 0, 1, 24, 0)).toThrow('Invalid hour');
    expect(() => adapter.createDatetime(2026, 0, 1, 0, 60)).toThrow('Invalid minute');
    expect(() => adapter.createDatetime(2026, 1, 30, 0, 0)).toThrow('Invalid date "30"');
  });
});

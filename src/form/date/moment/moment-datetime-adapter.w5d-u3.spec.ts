/**
 * @fileoverview Regression tests for Wave 5D dui-u3 S13-15: MomentDatetimeAdapter.createDatetime UTC alignment and optional options safety.
 * @zh Wave 5D dui-u3 S13-15 回归测试：验证 `MomentDatetimeAdapter` 遵循 `useUtc` 配置构造 UTC/本地 Moment、保留 locale，并安全处理 `@Optional()` 注入为 null/undefined。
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

describe('MomentDatetimeAdapter UTC & optional options (W5D dui-u3 S13-15)', () => {
  it('positive: useUtc=true 时 createDatetime 返回 UTC Moment，ISO 序列化无时区偏移且保留 locale', () => {
    const delegate = createMomentDelegate('zh-cn', { useUtc: true });
    const adapter = new MomentDatetimeAdapter('zh-cn', { useUtc: true }, delegate);

    const dt = adapter.createDatetime(2026, 5, 10, 0, 30);

    expect(dt.isUTC()).toBe(true);
    expect(dt.toISOString()).toBe('2026-06-10T00:30:00.000Z');
    expect(dt.year()).toBe(2026);
    expect(dt.month()).toBe(5);
    expect(dt.date()).toBe(10);
    expect(dt.hour()).toBe(0);
    expect(dt.minute()).toBe(30);
    expect(dt.locale()).toBe('zh-cn');

    // 与 MomentDateAdapter(useUtc: true).createDate 保持完全一致的 UTC 基准
    const d = delegate.createDate(2026, 5, 10);
    expect(d.isUTC()).toBe(true);
    expect(dt.utcOffset()).toBe(d.utcOffset());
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

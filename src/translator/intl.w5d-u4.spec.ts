/**
 * @fileoverview Regression tests for Internationalization locale normalization and millisecond formatting (Wave 5D Stage 1 Batch dui-u4, Item T3_ts_dui-S17-09).
 * @zh Internationalization 下划线区域码规范化与毫秒 S/SS 格式化回归测试（Wave 5D Stage 1 Batch dui-u4，缺陷 T3_ts_dui-S17-09）。
 */

import { Internationalization, setCulture } from './intl';

describe('Internationalization (Wave 5D dui-u4 / T3_ts_dui-S17-09)', () => {
  afterEach(() => {
    setCulture('en-US');
  });

  it('normalizes underscore locale codes (zh_CN, en_US, zh_Hans_CN) before invoking Intl.NumberFormat', () => {
    setCulture('zh_CN');
    const globalZh = new Internationalization();
    expect(() => globalZh.getNumberFormat({ format: 'N2' })).not.toThrow();
    expect(globalZh.formatNumber(1234.5, { format: 'N2' })).toBe('1,234.50');

    const enUnderscore = new Internationalization('en_US');
    expect(() => enUnderscore.getNumberFormat({ format: 'C2', currency: 'USD' })).not.toThrow();
    expect(enUnderscore.formatNumber(98.7, { format: 'C2', currency: 'USD' })).toBe('$98.70');

    const zhScript = new Internationalization('zh_Hans_CN');
    expect(() => zhScript.getNumberFormat({ minimumFractionDigits: 1 })).not.toThrow();
    expect(zhScript.formatNumber(42, { minimumFractionDigits: 1 })).toBe('42.0');
  });

  it('falls back gracefully to en-US for malformed or blank locale strings without throwing RangeError', () => {
    for (const badLocale of ['invalid!!!locale', '___', '   ', '12345']) {
      const intl = new Internationalization(badLocale);
      expect(() => intl.getNumberFormat({ format: 'N2' })).not.toThrow();
      expect(intl.formatNumber(1000, { format: 'N2' })).toBe('1,000.00');
    }

    setCulture('not_a_valid_locale!!!');
    const fallbackGlobal = new Internationalization();
    expect(() => fallbackGlobal.formatNumber(12.3, { format: 'N2' })).not.toThrow();
    expect(fallbackGlobal.formatNumber(12.3, { format: 'N2' })).toBe('12.30');
  });

  it('formats fractional seconds (S, SS, SSS, SSSS) by zero-padding milliseconds to 3 digits before slicing', () => {
    const intl = new Internationalization('en_US');

    const d5ms = new Date(2026, 7, 22, 9, 8, 7, 5);
    expect(intl.formatDate(d5ms, { format: 'HH:mm:ss.S' })).toBe('09:08:07.0');
    expect(intl.formatDate(d5ms, { format: 'HH:mm:ss.SS' })).toBe('09:08:07.00');
    expect(intl.formatDate(d5ms, { format: 'HH:mm:ss.SSS' })).toBe('09:08:07.005');
    expect(intl.formatDate(d5ms, { format: 'HH:mm:ss.SSSS' })).toBe('09:08:07.0050');

    const d56ms = new Date(2026, 7, 22, 9, 8, 7, 56);
    expect(intl.formatDate(d56ms, { format: 'S' })).toBe('0');
    expect(intl.formatDate(d56ms, { format: 'SS' })).toBe('05');
    expect(intl.formatDate(d56ms, { format: 'SSS' })).toBe('056');

    const d123ms = new Date(2026, 7, 22, 9, 8, 7, 123);
    expect(intl.formatDate(d123ms, { format: 'S' })).toBe('1');
    expect(intl.formatDate(d123ms, { format: 'SS' })).toBe('12');
    expect(intl.formatDate(d123ms, { format: 'SSS' })).toBe('123');
    expect(intl.formatDate(d123ms, { format: 'SSSSS' })).toBe('12300');

    const d0ms = new Date(2026, 7, 22, 9, 8, 7, 0);
    expect(intl.formatDate(d0ms, { format: 'S|SS|SSS' })).toBe('0|00|000');
  });
});

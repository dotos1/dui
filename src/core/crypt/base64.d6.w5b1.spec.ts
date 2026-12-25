/**
 * @fileoverview Regression tests for Batch D6 Item 1 (T3_ts_dui-S11-06): base64 native encodeString/decodeString.
 * @zh Batch D6 第 1 项（T3_ts_dui-S11-06）回归测试：验证 `base64.encodeString` 与 `base64.decodeString` 使用原生 `globalThis.btoa`/`atob` 与回退路径。
 */

import { base64 } from './base64';
import { Dui } from '@dotos1/dui/core';

describe('base64 encodeString / decodeString (D6 T3_ts_dui-S11-06)', () => {
  const origEncodeFlag = base64.HAS_NATIVE_ENCODE_;
  const origDecodeFlag = base64.HAS_NATIVE_DECODE_;

  afterEach(() => {
    base64.HAS_NATIVE_ENCODE_ = origEncodeFlag;
    base64.HAS_NATIVE_DECODE_ = origDecodeFlag;
    Reflect.deleteProperty(Dui, 'btoa');
    Reflect.deleteProperty(Dui, 'atob');
  });

  it('positive: encodes and decodes standard strings via native globalThis.btoa / globalThis.atob without crashing', () => {
    expect(base64.HAS_NATIVE_ENCODE_).toBe(true);
    expect(base64.HAS_NATIVE_DECODE_).toBe(true);

    const encoded = base64.encodeString('Hello, DUI!');
    expect(encoded).toBe('SGVsbG8sIERVSSE=');

    const decoded = base64.decodeString(encoded);
    expect(decoded).toBe('Hello, DUI!');
  });

  it('positive: supports webSafe encoding and decoding round-trip', () => {
    const input = 'subjects?_d=1&x=>>';
    const webSafeEncoded = base64.encodeString(input, true);
    expect(webSafeEncoded).not.toContain('+');
    expect(webSafeEncoded).not.toContain('/');
    expect(base64.decodeString(webSafeEncoded, true)).toBe(input);
  });

  it('negative: never invokes a decoy Dui.btoa during encodeString or decodeString', () => {
    let decoyCalled = 0;
    const decoyBtoa = (): string => {
      decoyCalled++;
      return 'WRONG_DECOY';
    };
    Reflect.set(Dui, 'btoa', decoyBtoa);

    const encoded = base64.encodeString('secret');
    expect(encoded).toBe('c2VjcmV0');
    expect(decoyCalled).toBe(0);

    const decoded = base64.decodeString('c2VjcmV0');
    expect(decoded).toBe('secret');
    expect(decoyCalled).toBe(0);
  });

  it('negative: falls back to JS implementation cleanly when native support is unavailable', () => {
    base64.HAS_NATIVE_ENCODE_ = false;
    base64.HAS_NATIVE_DECODE_ = false;

    const encoded = base64.encodeString('fallback-check');
    expect(encoded).toBe('ZmFsbGJhY2stY2hlY2s=');
    expect(base64.decodeString(encoded)).toBe('fallback-check');
  });

  it('含中文的字符串不抛错，结果与字节编码一致', () => {
    const native = base64.encodeString('井a');
    base64.HAS_NATIVE_ENCODE_ = false;
    expect(native).toBe(base64.encodeString('井a'));
  });
});

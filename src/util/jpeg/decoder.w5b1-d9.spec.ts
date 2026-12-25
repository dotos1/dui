/**
 * @fileoverview Regression tests for Wave 5B-1 Batch D9 item T3_ts_dui-S19-01 (JPEG decoder safety bounds).
 * @zh Wave 5B-1 Batch D9 `T3_ts_dui-S19-01` 回归测试：JPEG 解码器采样因子、分辨率/内存上限、EOF 与单分量边界校验。
 */

import * as BufferModule from 'buffer';
import { decode } from './decoder';
import { encode } from './encoder';

/**
 * Builds a minimal baseline grayscale (1-component) JPEG with optional custom DRI restart interval,
 * sampling factors, dimensions, and scan truncation.
 */
function buildSyntheticGrayscaleJpeg(options: {
  width: number;
  height: number;
  hFactor?: number;
  vFactor?: number;
  resetInterval?: number;
  truncateScan?: boolean;
}): Uint8Array {
  const hFactor: number = options.hFactor ?? 1;
  const vFactor: number = options.vFactor ?? 1;
  const bytes: number[] = [];
  const pushU16 = (val: number): void => {
    bytes.push((val >> 8) & 0xff, val & 0xff);
  };

  // SOI
  pushU16(0xffd8);

  // DQT (table 0, 8-bit, all 1s)
  pushU16(0xffdb);
  pushU16(67);
  bytes.push(0x00);
  for (let i = 0; i < 64; i++) {
    bytes.push(1);
  }

  // SOF0 (1 component)
  pushU16(0xffc0);
  pushU16(11);
  bytes.push(8); // precision
  pushU16(options.height);
  pushU16(options.width);
  bytes.push(1); // componentsCount = 1
  bytes.push(1); // componentId = 1
  bytes.push(((hFactor & 0x0f) << 4) | (vFactor & 0x0f));
  bytes.push(0); // quantizationIdx = 0

  // DHT DC table 0: symbol 0 -> 1-bit code '0'
  pushU16(0xffc4);
  pushU16(20);
  bytes.push(0x00);
  bytes.push(1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
  bytes.push(0x00);

  // DHT AC table 0: symbol 0x00 (EOB) -> 1-bit code '0'
  pushU16(0xffc4);
  pushU16(20);
  bytes.push(0x10);
  bytes.push(1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
  bytes.push(0x00);

  // Optional DRI
  if (typeof options.resetInterval === 'number') {
    pushU16(0xffdd);
    pushU16(4);
    pushU16(options.resetInterval);
  }

  // SOS (1 component)
  pushU16(0xffda);
  pushU16(8);
  bytes.push(1); // selectorsCount = 1
  bytes.push(1, 0x00); // component 1, DC=0, AC=0
  bytes.push(0, 63, 0);

  if (options.truncateScan) {
    // Truncated: zero scan bytes and no EOI
    return new Uint8Array(bytes);
  }

  // Scan data: 1 block needs 2 zero bits (DC=0, AC=EOB) -> single 0x00 byte covers up to 4 blocks
  const blockCount: number = Math.ceil(options.width / 8) * Math.ceil(options.height / 8);
  const scanBytes: number = Math.max(1, Math.ceil((blockCount * 2) / 8));
  for (let i = 0; i < scanBytes; i++) {
    bytes.push(0x00);
  }

  // EOI
  pushU16(0xffd9);
  return new Uint8Array(bytes);
}

describe('JPEG decoder hardening (T3_ts_dui-S19-01)', () => {
  it('decodes a valid encoded JPEG in both Buffer and Uint8Array modes without allocUnsafe', () => {
    const width: number = 16;
    const height: number = 16;
    const rgba: Uint8Array = new Uint8Array(width * height * 4);
    for (let i = 0; i < rgba.length; i += 4) {
      rgba[i] = 200;
      rgba[i + 1] = 100;
      rgba[i + 2] = 50;
      rgba[i + 3] = 255;
    }

    const encoded = encode({ data: rgba, width, height }, 90);
    const allocUnsafeSpy = spyOn(BufferModule.Buffer, 'allocUnsafe').and.callThrough();
    const decodedBuf = decode(encoded.data);
    expect(decodedBuf.width).toBe(width);
    expect(decodedBuf.height).toBe(height);
    expect(decodedBuf.data.length).toBe(width * height * 4);
    expect(allocUnsafeSpy).not.toHaveBeenCalled();
    // Approximate RGB check after JPEG lossy compression
    expect(decodedBuf.data[0]).toBeGreaterThan(170);
    expect(decodedBuf.data[1]).toBeGreaterThan(70);
    expect(decodedBuf.data[1]).toBeLessThan(130);
    expect(decodedBuf.data[2]).toBeLessThan(80);
    expect(decodedBuf.data[3]).toBe(255);

    const decodedTyped = decode(encoded.data, { useTArray: true });
    expect(decodedTyped.data instanceof Uint8Array).toBe(true);
    expect(decodedTyped.width).toBe(width);
    expect(decodedTyped.height).toBe(height);
  });

  it('decodes single-component JPEG cleanly when DRI resetInterval exceeds mcuExpected', () => {
    // 8x8 grayscale => mcuExpected = 1, resetInterval = 50 must break at mcu === mcuExpected
    const jpeg: Uint8Array = buildSyntheticGrayscaleJpeg({
      width: 8,
      height: 8,
      resetInterval: 50,
    });
    const decoded = decode(jpeg, { useTArray: true });
    expect(decoded.width).toBe(8);
    expect(decoded.height).toBe(8);
    expect(decoded.data.length).toBe(8 * 8 * 4);
    // Zero DC/AC coefficients decode to mid-gray 128
    expect(decoded.data[0]).toBe(128);
    expect(decoded.data[3]).toBe(255);
  });

  it('rejects zero horizontal or vertical sampling factor instead of dividing by zero / hanging', () => {
    const zeroH: Uint8Array = buildSyntheticGrayscaleJpeg({ width: 8, height: 8, hFactor: 0, vFactor: 1 });
    const zeroV: Uint8Array = buildSyntheticGrayscaleJpeg({ width: 8, height: 8, hFactor: 1, vFactor: 0 });
    expect(() => decode(zeroH)).toThrow(/sampling factor/i);
    expect(() => decode(zeroV)).toThrow(/sampling factor/i);
  });

  it('rejects oversized 65535x65535 dimensions before allocating blocks (OOM DoS protection)', () => {
    const hugeJpeg: Uint8Array = buildSyntheticGrayscaleJpeg({ width: 65535, height: 65535 });
    expect(() => decode(hugeJpeg)).toThrow(/maxResolutionInMP/i);
  });

  it('enforces maxMemoryUsageInMB option before block/buffer allocation', () => {
    const jpeg: Uint8Array = buildSyntheticGrayscaleJpeg({ width: 1024, height: 1024 });
    expect(() => decode(jpeg, { maxMemoryUsageInMB: 1 })).toThrow(/maxMemoryUsageInMB/i);
  });

  it('fails cleanly on truncated scan streams instead of reading undefined bits forever', () => {
    const truncated: Uint8Array = buildSyntheticGrayscaleJpeg({
      width: 8,
      height: 8,
      truncateScan: true,
    });
    expect(() => decode(truncated)).toThrow(/EOF|marker/i);
  });
});

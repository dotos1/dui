/**
 * @fileoverview Regression tests for TinyColor format handling and semi-transparent toString/clone (Batch D5: S11-05).
 * @zh TinyColor 格式转换与半透明颜色 toString/clone 回归测试（批次 D5：S11-05）。
 */

import { TinyColor, tinycolor } from './tinycolor';

describe('TinyColor (W5B1-D5: S11-05)', () => {
  it('does not crash on toString() or clone() for semi-transparent colors', () => {
    const rgba = new TinyColor('rgba(255, 0, 0, 0.5)');
    expect(rgba.format).toBe('rgb');
    expect(rgba.toString()).toBe('rgba(255, 0, 0, 0.5)');

    const cloned = rgba.clone();
    expect(cloned.r).toBe(255);
    expect(cloned.g).toBe(0);
    expect(cloned.b).toBe(0);
    expect(cloned.a).toBe(0.5);

    const hex8 = new TinyColor('#ff000080');
    expect(hex8.toString()).toBe('rgba(255, 0, 0, 0.5)');
    expect(hex8.toString('hex8')).toBe('#ff000080');

    const transparentName = new TinyColor('transparent');
    expect(transparentName.toString()).toBe('transparent');

    // Invalid color with alpha < 1 must also not throw on toString()
    const invalidWithAlpha = new TinyColor('not-a-color').setAlpha(0.5);
    expect(() => invalidWithAlpha.toString()).not.toThrow();
  });

  it('honors explicit target formats in toString(format) and opts.format in constructor', () => {
    const red = tinycolor('#ff0000');
    expect(red.format).toBe('hex');
    expect(red.toString()).toBe('#ff0000');
    expect(red.toString('rgb')).toBe('rgb(255, 0, 0)');
    expect(red.toString('hsl')).toBe('hsl(0, 100%, 50%)');
    expect(red.toString('hsv')).toBe('hsv(0, 100%, 100%)');
    expect(red.toString('hex8')).toBe('#ff0000ff');
    expect(red.toString('name')).toBe('red');

    const withOpts = new TinyColor('rgba(255, 0, 0, 0.5)', { format: 'hsl' });
    expect(withOpts.format).toBe('hsl');
    expect(withOpts.toString()).toBe('hsla(0, 100%, 50%, 0.5)');
  });
});

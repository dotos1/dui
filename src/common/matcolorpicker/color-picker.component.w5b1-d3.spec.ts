/**
 * @fileoverview Regression tests for ColorPickerComponent common/unknown palette safety and CVA clearing contract (W5B1-D3 / T3_ts_dui-S06-11 & S06-12).
 * @zh ColorPickerComponent 色板空安全与 CVA 清除契约回归测试（W5B1-D3 / T3_ts_dui-S06-11 & S06-12）。
 */

import { ColorPickerComponent } from './color-picker.component';

describe('ColorPickerComponent (W5B1-D3 / T3_ts_dui-S06-11 & S06-12)', () => {
  function setup() {
    const cmp = new ColorPickerComponent();
    const changes: string[] = [];
    const touches: string[] = [];
    const emitted: Array<{ palette: string; hue: string; class: string; bg: string; fg: string }> = [];
    cmp.registerOnChange((v: string) => changes.push(v));
    cmp.registerOnTouched((v: string) => touches.push(v));
    cmp.colorChanged.subscribe((v: { palette: string; hue: string; class: string; bg: string; fg: string }) => emitted.push(v));
    const stopPropagation = jasmine.createSpy('stopPropagation');
    const event = { stopPropagation };
    return { cmp, changes, touches, emitted, event };
  }

  describe('T3_ts_dui-S06-11: common & unknown palette safety', () => {
    it('excludes common (lacking contrast) from rendered palette list and does not crash if selected directly', () => {
      const { cmp, event } = setup();
      expect(Object.prototype.hasOwnProperty.call(cmp.colors, 'common')).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(cmp.colors, 'blue')).toBe(true);

      expect(() => cmp.selectPalette(event, 'common')).not.toThrow();
      expect(cmp.selectedColor.fg).toBe('');

      expect(() => cmp.writeValue('unknown-palette-500')).not.toThrow();
      expect(cmp.selectedColor.bg).toBe('');
      expect(cmp.selectedColor.fg).toBe('');
    });

    it('resolves valid palette background and contrast foreground normally', () => {
      const { cmp, event, changes } = setup();
      cmp.selectPalette(event, 'blue');
      expect(cmp.selectedColor.class).toBe('blue-500');
      expect(cmp.selectedColor.bg).toBeTruthy();
      expect(cmp.selectedColor.fg).toBeTruthy();
      expect(changes).toEqual(['blue-500']);
    });
  });

  describe('T3_ts_dui-S06-12: CVA clear contract and _color sync', () => {
    it('removeColor emits empty string instead of "-" and syncs _color so re-binding works', () => {
      const { cmp, changes, touches, emitted, event } = setup();
      cmp.writeValue('blue-500');
      expect(cmp.color).toBe('blue-500');

      cmp.removeColor(event);
      expect(cmp.selectedColor.class).toBe('');
      expect(cmp.selectedColor.bg).toBe('');
      expect(cmp.selectedColor.fg).toBe('');
      expect(cmp.color).toBe('');
      expect(changes).toEqual(['']);
      expect(touches).toEqual(['']);
      expect(emitted.length).toBe(1);
      expect(emitted[0].class).toBe('');

      // Re-binding the previous color after clearing MUST NOT be ignored
      cmp.color = 'blue-500';
      expect(cmp.selectedPalette).toBe('blue');
      expect(cmp.selectedHue).toBe('500');
      expect(cmp.color).toBe('blue-500');
    });

    it('selecting a palette after removeColor restores default hue 500 and writeValue("") resets view without notifying form', () => {
      const { cmp, changes, event } = setup();
      cmp.writeValue('red-500');
      cmp.removeColor(event);
      changes.length = 0;

      cmp.selectPalette(event, 'green');
      expect(cmp.selectedColor.class).toBe('green-500');
      expect(changes).toEqual(['green-500']);

      changes.length = 0;
      cmp.writeValue('');
      expect(cmp.selectedColor.class).toBe('');
      expect(cmp.color).toBe('');
      expect(changes).toEqual([]);
    });
  });
});

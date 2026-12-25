/**
 * @fileoverview Module `src/common/matcolorpicker/color-picker.component.ts` providing color picker component definitions and implementation.
 * @zh 模块文件 `src/common/matcolorpicker/color-picker.component.ts`，提供颜色选择器组件相关的定义与实现。
 */

import { Component, EventEmitter, forwardRef, Input, Output, ViewEncapsulation,ChangeDetectionStrategy } from '@angular/core';
import { duiAnimations } from '@dotos1/dui/common/animations';
import { MatColors } from '@dotos1/dui/core/color';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

/**
 * Type alias `MatPaletteEntry` representing a Material color palette dictionary with optional contrast map.
 * @zh 类型别名 `MatPaletteEntry`，表示带可选对比色映射表的 Material 调色板条目。
 */
type MatPaletteEntry = Record<string, string | Record<string, string> | undefined> & {
  contrast?: Record<string, string>;
};

/**
 * Checks whether an unknown value is a palette entry object.
 * @zh 检查未知值是否为调色板条目对象。
 * @param value - Value to check (`unknown`) / 待检查的值（`unknown`）
 * @returns Result of type `boolean` / 类型为 `boolean` 的返回值
 */
function isPaletteEntry(value: unknown): value is MatPaletteEntry {
  return value !== null && typeof value === 'object';
}

/**
 * Constant/variable `MATERIAL_COLOR_PICKER_VALUE_ACCESSOR` defining material color picker value accessor in `src/common/matcolorpicker`.
 * @zh 常量/变量 `MATERIAL_COLOR_PICKER_VALUE_ACCESSOR`，定义 `src/common/matcolorpicker` 中的MATERIAL颜色选择器值访问器。
 */
export const MATERIAL_COLOR_PICKER_VALUE_ACCESSOR = {
  provide: NG_VALUE_ACCESSOR,
  useExisting: forwardRef(() => ColorPickerComponent),
  multi: true
};

/**
 * Material-style palette color picker: pick a base color then a shade (hue), implements
 * `ControlValueAccessor` so it works with Angular forms.
 * @zh Material 风格的调色板颜色选择器：先选基础色再选色阶（hue），实现了 `ControlValueAccessor`，
 * 可直接用于 Angular 表单。
 */
@Component({
  selector: 'color-picker',
  templateUrl: './color-picker.component.html',
  styleUrls: ['./color-picker.component.scss'],
  changeDetection: ChangeDetectionStrategy.Default,
  animations: duiAnimations,
  encapsulation: ViewEncapsulation.None,
  providers: [MATERIAL_COLOR_PICKER_VALUE_ACCESSOR],
  standalone: false
})
export class ColorPickerComponent implements ControlValueAccessor {
  /**
   * Property `colors` (`any`) storing colors.
   * @zh 可选的调色板集合，来自 `MatColors.all`。
   * @zh 可选的调色板集合，来自 `MatColors.all`。
   */
  colors;
  /**
   * @zh 可选的色阶（hue）列表。
   * @zh 可选的色阶（hue）列表。
   */
  hues: string[];
  /**
   * Property `view` (`string`) storing view.
   * @zh 当前显示的面板视图：`'palettes'`（调色板）或 `'hues'`（色阶）。
   * @zh 当前显示的面板视图：`'palettes'`（调色板）或 `'hues'`（色阶）。
   */
  view: string;
  /**
   * @zh 当前选中的颜色对象（含 palette/hue/class/bg/fg）。
   * @zh 当前选中的颜色对象（含 palette/hue/class/bg/fg）。
   */
  selectedColor;
  /**
   * Property `selectedPalette` (`string`) storing selected palette.
   * @zh 当前选中的调色板名称。
   * @zh 当前选中的调色板名称。
   */
  selectedPalette: string;
  /**
   * @zh 当前选中的色阶（hue）。
   * @zh 当前选中的色阶（hue）。
   */
  selectedHue: string;

  /**
   * Emits the selected color object whenever it changes.
   * @zh 选中颜色发生变化时发出对应的颜色对象。
   */
  @Output()
  colorChanged;

  // Private
  /**
   * Property `_color` (`string`) storing color.
   * @zh 属性 `_color`（类型：`string`），用于存储或配置颜色。
   */
  private _color: string;
  /**
   * Property `_modelChange` (`(value: any) => void`) storing model change.
   * @zh 属性 `_modelChange`（类型：`(value: any) => void`），用于存储或配置模型变更。
   */
  private _modelChange: (value) => void;
  /**
   * Property `_modelTouched` (`(value: any) => void`) storing model touched.
   * @zh 属性 `_modelTouched`（类型：`(value: any) => void`），用于存储或配置模型是否已触碰。
   */
  private _modelTouched: (value) => void;

  /**
   * Constructor

   * @zh 创建 `ColorPickerComponent` 实例，并初始化其依赖项与内部状态。
   */
  constructor() {
    // Set the defaults
    this.colorChanged = new EventEmitter();
    const filteredColors: Record<string, MatPaletteEntry> = {};
    for (const [key, palette] of Object.entries<unknown>(MatColors.all)) {
      if (isPaletteEntry(palette) && 'contrast' in palette) {
        filteredColors[key] = palette;
      }
    }
    this.colors = filteredColors;
    this.hues = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', 'A100', 'A200', 'A400', 'A700'];
    this.selectedHue = '500';
    this.view = 'palettes';

    // Set the private defaults
    this._color = '';
    this._modelChange = () => {
    };
    this._modelTouched = () => {
    };
  }

  /**
   * The current color, encoded as `<palette>-<hue>` (e.g. `red-500`).
   * @zh 当前颜色，编码为 `<调色板>-<色阶>` 格式（如 `red-500`）。
   */
  @Input()
  set color(value) {
    if (value == null || this._color === value) {
      return;
    }
    if (value === '') {
      this._color = '';
      this.selectedPalette = '';
      this.selectedHue = '';
      return;
    }
    const colorParts = String(value).split('-');
    if (colorParts.length >= 2) {
      this.selectedHue = colorParts[colorParts.length - 1];
      colorParts.pop();
      this.selectedPalette = colorParts.join('-');
    } else {
      this.selectedPalette = colorParts[0];
      this.selectedHue = '500';
    }
    this._color = value;
  }

  /**
   * The current color, encoded as `<palette>-<hue>` (e.g. `red-500`).
   * @zh 当前颜色，编码为 `<调色板>-<色阶>` 格式（如 `red-500`）。
   */
  get color(): string {
    return this._color;
  }

  /**
   * @zh Angular 表单 `ControlValueAccessor` 接口方法：注册值变化回调。
   * @zh Angular 表单 `ControlValueAccessor` 接口方法：注册值变化回调。
   */
  registerOnChange(fn): void {
    this._modelChange = fn;
  }

  /**
   * @zh Angular 表单 `ControlValueAccessor` 接口方法：注册触摸回调。
   * @zh Angular 表单 `ControlValueAccessor` 接口方法：注册触摸回调。
   */
  registerOnTouched(fn): void {
    this._modelTouched = fn;
  }

  /**
   * @zh Angular 表单 `ControlValueAccessor` 接口方法：写入外部传入的值。
   * @zh Angular 表单 `ControlValueAccessor` 接口方法：写入外部传入的值。
   */
  writeValue(color): void {
    // Preserve existing null/undefined no-op behavior verified by color-picker.component.spec.ts
    if (color == null) {
      return;
    }
    if (color === '') {
      this.view = 'palettes';
      this.color = '';
      this.updateSelectedColor(false);
      return;
    }
    this.color = color;
    this.updateSelectedColor(false);
  }

  /**
   * Switches to the hue-selection view for the given palette.
   * @zh 切换到给定调色板的色阶选择视图。
   */
  selectPalette(event, palette?): void {
    event.stopPropagation();
    this.view = 'hues';
    this.selectedPalette = palette;
    if (palette && !this.selectedHue) {
      this.selectedHue = '500';
    }
    this.updateSelectedColor();
  }

  /**
   * Selects the given hue within the currently selected palette.
   * @zh 在当前选中的调色板内选择给定的色阶。
   */
  selectHue(event, hue): void {
    event.stopPropagation();
    this.selectedHue = hue;
    this.updateSelectedColor();
  }

  /**
   * Clears the current selection and returns to the palette-selection view.
   * @zh 清除当前选择并返回调色板选择视图。
   */
  removeColor(event): void {
    // Stop propagation
    event.stopPropagation();

    // Return to the 'palettes' view
    this.view = 'palettes';

    // Clear the selected palette and hue
    this.selectedPalette = '';
    this.selectedHue = '';

    // Update the selected color
    this.updateSelectedColor();
  }

  /**
   * Update selected color
   * @zh 执行 `updateSelectedColor`，用于更新已选中颜色。
   * @param emitModelChange - Whether to propagate model change callbacks (`boolean`, default: `true`) / 是否向表单控件回调发射变更（默认值：`true`）
   */
  updateSelectedColor(emitModelChange: boolean = true): void {
    if (this.selectedColor && this.selectedColor.palette === this.selectedPalette && this.selectedColor.hue === this.selectedHue) {
      return;
    }

    const rawPalette: unknown = this.selectedPalette ? MatColors.getColor(this.selectedPalette) : null;
    const paletteObj: MatPaletteEntry | null = isPaletteEntry(rawPalette) ? rawPalette : null;
    const colorClass = this.selectedPalette && this.selectedHue
      ? `${this.selectedPalette}-${this.selectedHue}`
      : '';
    const bgVal = paletteObj ? paletteObj[this.selectedHue] : undefined;
    const bg: string = typeof bgVal === 'string' ? bgVal : '';
    const fgVal = paletteObj?.contrast ? paletteObj.contrast[this.selectedHue] : undefined;
    const fg: string = typeof fgVal === 'string' ? fgVal : '';

    // Set the selected color object
    this.selectedColor = {
      palette: this.selectedPalette,
      hue: this.selectedHue,
      class: colorClass,
      bg,
      fg
    };
    this._color = colorClass;

    if (emitModelChange) {
      // Emit the color changed event
      this.colorChanged.emit(this.selectedColor);

      // Mark the model as touched
      this._modelTouched(this.selectedColor.class);

      // Update the model
      this._modelChange(this.selectedColor.class);
    }
  }

  /**
   * Returns to the palette-selection view without changing the current selection.
   * @zh 返回调色板选择视图，不改变当前选择。
   */
  goToPalettesView(event): void {
    event.stopPropagation();
    this.view = 'palettes';
  }

  /**
   * Sets the initial view (palettes or hues) shown when the picker menu opens, based on
   * whether a palette is already selected.
   * @zh 根据是否已选中调色板，设置选择器菜单打开时显示的初始视图（调色板或色阶）。
   */
  onMenuOpen(): void {
    if (!this.selectedPalette) {
      this.view = 'palettes';
    }
    else {
      this.view = 'hues';
    }
  }
}

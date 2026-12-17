/**
 * @fileoverview Module `src/common/colorpicker/components/github/github.component.ts` providing github component definitions and implementation.
 * @zh 模块文件 `src/common/colorpicker/components/github/github.component.ts`，提供github组件相关的定义与实现。
 */

import {  ChangeDetectionStrategy,  Component,  Input,} from '@angular/core';
import { ColorWrap, isValidHex } from '@dotos1/dui/common/colorpicker/common';
import { TriggerPopup } from '@dotos1/dui/common/trigger';

/**
 * Color picker rendered as a small popover-style swatch grid with a directional pointer
 * triangle, modeled after GitHub's label color picker.
 * @zh 以小型弹出式色块网格形式渲染的颜色选择器，带方向指示三角形，
 * 仿照 GitHub 标签颜色选择器样式。
 */
@Component({
  selector: 'color-github',
  template: `
  <div class="github-picker {{ triangle }}-triangle {{ className }}"
    [style.width.px]="width"
  >
    <div class="triangleShadow"></div>
    <div class="triangle"></div>
    <color-github-swatch *ngFor="let color of colors"
      [color]="color"
      (onClick)="handleBlockChange($event)"
      (onSwatchHover)="onSwatchHover.emit($event)"
    ></color-github-swatch>
  </div>
  `,
  styles: [
    `
  .github-picker {
    border-radius: 4px;
    position: relative;
    padding: 5px;
    display: flex;
    flex-wrap: wrap;
    box-sizing: border-box;
  }
  .triangleShadow {
    position: absolute;
    border-width: 8px;
    border-style: solid;
    border-image: initial;
  }
  .triangle {
    position: absolute;
    border-width: 7px;
    border-style: solid;
    border-color: transparent transparent rgb(255, 255, 255);
    border-image: initial;
  }
  .hide-triangle > .triangle {
    display: none;
  }
  .hide-triangle > .triangleShadow {
    display: none;
  }
  .top-left-triangle > .triangle {
    top: -14px;
    inset-inline-start: 10px;
  }
  .top-left-triangle > .triangleShadow {
    top: -16px;
    inset-inline-start: 9px;
  }
  .top-right-triangle > .triangle {
    top: -14px;
    inset-inline-end: 10px;
  }
  .top-right-triangle > .triangleShadow {
    top: -16px;
    inset-inline-end: 9px;
  }
  .bottom-right-triangle > .triangle {
    top: 35px;
    inset-inline-end: 10px;
    transform: rotate(180deg);
  }
  .bottom-right-triangle > .triangleShadow {
    top: 37px;
    inset-inline-end: 9px;
    transform: rotate(180deg);
  }
  `,
  ],
  host: {
    '(keydown)': '_handleKeydown($event)',
    hostID: 'color-github-' + Math.random().toString(36).substring(2, 15),
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
  preserveWhitespaces: false,
  standalone: false,
})
export class GithubComponent extends ColorWrap implements TriggerPopup {
  /**
   * Pixel value for picker width
   * @zh 输入属性 `width`（类型：`string | number`），用于配置宽度（默认值：`212`）。
   */
  @Input() width: string | number = 212;
  /**
   * Color squares to display
   * @zh 输入属性 `colors`（类型：`string[]`），用于配置颜色列表。
   */
  @Input() colors = [
    '#B80000',
    '#DB3E00',
    '#FCCB00',
    '#008B02',
    '#006B76',
    '#1273DE',
    '#004DCF',
    '#5300EB',
    '#EB9694',
    '#FAD0C3',
    '#FEF3BD',
    '#C1E1C5',
    '#BEDADC',
    '#C4DEF6',
    '#BED3F3',
    '#D4C4FB',
  ];
  /**
   * Input property `triangle` (`"hide" | "top-left" | "top-right" | "bottom-right"`) configuring triangle (default: `'top-left'`).
   * @zh 指示三角形的方向，或 `'hide'` 隐藏它。
   * @zh 指示三角形的方向，或 `'hide'` 隐藏它。
   */
  @Input() triangle: 'hide' | 'top-left' | 'top-right' | 'bottom-right' = 'top-left';

  /**
   * Creates an instance of `GithubComponent` and initializes its dependencies and internal state.
   * @zh 创建 `GithubComponent` 实例，并初始化其依赖项与内部状态。
   */
  constructor() {
    super();
  }

  /**
   * @hidden Applies a swatch click as the new color, if it's a valid hex.
   * @zh 内部使用，若色块点击的颜色是有效的十六进制值，则应用为新颜色。
   */
  handleBlockChange({ hex, $event }) {
    if (isValidHex(hex)) {
      this.handleChange({ hex, source: 'hex' }, $event);
    }
  }
  /**
   * @hidden Forwards a child component's change to `handleChange`.
   * @zh 内部使用，将子组件的变化转发给 `handleChange`。
   */
  handleValueChange({ data, $event }) {
    this.handleChange(data, $event);
  }
}

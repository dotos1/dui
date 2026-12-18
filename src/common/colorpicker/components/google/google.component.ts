/**
 * @fileoverview Module `src/common/colorpicker/components/google/google.component.ts` providing google component definitions and implementation.
 * @zh 模块文件 `src/common/colorpicker/components/google/google.component.ts`，提供google组件相关的定义与实现。
 */


import {
  AfterViewChecked,
  ChangeDetectionStrategy,  ChangeDetectorRef,  Component,  Input, ViewEncapsulation,
} from '@angular/core';
import {  ColorWrap,  isValidHex,  zDepth,} from '@dotos1/dui/common/colorpicker/common';
import { TriggerPopup } from '@dotos1/dui/common/trigger';
import { SketchDialogComponent } from '../sketch/sketch-dialog.component';
import { DialogService } from '@dotos1/dui/common/dialogs';
import { GoogleColorService } from './google-color.services';

/**
 * Angular component `GoogColorPickerComponent` (selector: 'goog-color-picker') providing goog color picker component presentation and interaction in `src/common/colorpicker/components/google`.
 * @zh Angular 组件 `GoogColorPickerComponent`（selector: 'goog-color-picker'），提供Goog颜色选择器组件的视图渲染与交互逻辑（位于 `src/common/colorpicker/components/google`）。
 */
@Component({
  selector: 'goog-color-picker',
  templateUrl: './google.component.html',
  styleUrls: ['./google.component.scss'],
  encapsulation: ViewEncapsulation.None,
  host: {
    '(keydown)': '_handleKeydown($event)',
    hostID: 'goog-color-picker-' + Math.random().toString(36).substring(2, 15)
  },
   changeDetection: ChangeDetectionStrategy.OnPush,
   preserveWhitespaces: true,
  standalone: false,
})
/**
 * Google-Docs-style color picker: a fixed palette grid plus a user-managed row of custom colors.
 * @zh Google 文档风格的颜色选择器：固定调色板网格，加一行用户自行管理的自定义颜色。
 */
export class GoogColorPickerComponent extends ColorWrap implements TriggerPopup,AfterViewChecked {
  /**
   * Property `customcolors` (`string[]`) storing customcolors (default: `[ '#cf1717' ]`).
   * @zh 用户添加的自定义颜色列表。
   * @zh 用户添加的自定义颜色列表。
   */
  customcolors = [
    '#cf1717'
  ]
  /**
   * Input property `colors` (`string[][]`) configuring colors.
   * @zh 固定调色板颜色列表，每项为 `[十六进制值, 中文名称]`。
   * @zh 固定调色板颜色列表，每项为 `[十六进制值, 中文名称]`。
   */
  @Input() colors = [
      ['#000000', 'COLORPICKER.BLACK'],
      ['#434343', 'COLORPICKER.DARK_GRAY_4'],
      ['#666666', 'COLORPICKER.DARK_GRAY_3'],
      ['#999999', 'COLORPICKER.DARK_GRAY_2'],
      ['#b7b7b7', 'COLORPICKER.DARK_GRAY_1'],
      ['#cccccc', 'COLORPICKER.GRAY'],
      ['#d9d9d9', 'COLORPICKER.LIGHT_GRAY_1'],
      ['#efefef', 'COLORPICKER.LIGHT_GRAY_2'],
      ['#f3f3f3', 'COLORPICKER.LIGHT_GRAY_3'],
      ['#FFFFFF', 'COLORPICKER.WHITE'],

      ['#980000', 'COLORPICKER.RED_BERRY'],
      ['#FF0000', 'COLORPICKER.RED'],
      ['#FF9900', 'COLORPICKER.ORANGE'],
      ['#FFFF00', 'COLORPICKER.YELLOW'],
      ['#00FF00', 'COLORPICKER.GREEN'],
      ['#00FFFF', 'COLORPICKER.CYAN'],
      ['#4A86E8', 'COLORPICKER.CORNFLOWER_BLUE'],
      ['#0000FF', 'COLORPICKER.BLUE'],
      ['#9900FF', 'COLORPICKER.PURPLE'],
      ['#FF00FF', 'COLORPICKER.MAGENTA'],

      ['#E6B8AF', 'COLORPICKER.LIGHT_RED_BERRY_3'],
      ['#F4CCCC', 'COLORPICKER.LIGHT_RED_3'],
      ['#FCE5CD', 'COLORPICKER.LIGHT_ORANGE_3'],
      ['#FFF2CC', 'COLORPICKER.LIGHT_YELLOW_3'],
      ['#D9EAD3', 'COLORPICKER.LIGHT_GREEN_3'],
      ['#D0E0E3', 'COLORPICKER.LIGHT_CYAN_3'],
      ['#C9DAF8', 'COLORPICKER.LIGHT_CORNFLOWER_BLUE_3'],
      ['#CFE2F3', 'COLORPICKER.LIGHT_BLUE_3'],
      ['#D9D2F9', 'COLORPICKER.LIGHT_PURPLE_3'],
      ['#EAD1DC', 'COLORPICKER.LIGHT_MAGENTA_3'],

      ['#DD7E68', 'COLORPICKER.LIGHT_RED_BERRY_2'],
      ['#EA9999', 'COLORPICKER.LIGHT_RED_2'],
      ['#F9CB9C', 'COLORPICKER.LIGHT_ORANGE_2'],
      ['#FFE599', 'COLORPICKER.LIGHT_YELLOW_2'],
      ['#B6D7A8', 'COLORPICKER.LIGHT_GREEN_2'],
      ['#A2C4C9', 'COLORPICKER.LIGHT_CYAN_2'],
      ['#A4C2F4', 'COLORPICKER.LIGHT_CORNFLOWER_BLUE_2'],
      ['#9FC5E8', 'COLORPICKER.LIGHT_BLUE_2'],
      ['#B4A7D6', 'COLORPICKER.LIGHT_PURPLE_2'],
      ['#D5A6BD', 'COLORPICKER.LIGHT_MAGENTA_2'],

      ['#CC4125', 'COLORPICKER.LIGHT_RED_BERRY_1'],
      ['#E06666', 'COLORPICKER.LIGHT_RED_1'],
      ['#F6B26B', 'COLORPICKER.LIGHT_ORANGE_1'],
      ['#FFD966', 'COLORPICKER.LIGHT_YELLOW_1'],
      ['#93C47D', 'COLORPICKER.LIGHT_GREEN_1'],
      ['#76A5AF', 'COLORPICKER.LIGHT_CYAN_1'],
      ['#6D9EEB', 'COLORPICKER.LIGHT_CORNFLOWER_BLUE_1'],
      ['#6FA8DC', 'COLORPICKER.LIGHT_BLUE_1'],
      ['#8E7CC3', 'COLORPICKER.LIGHT_PURPLE_1'],
      ['#C27BA0', 'COLORPICKER.LIGHT_MAGENTA_1'],

      ['#A61C00', 'COLORPICKER.DARK_RED_BERRY_1'],
      ['#CC0000', 'COLORPICKER.DARK_RED_1'],
      ['#E69138', 'COLORPICKER.DARK_ORANGE_1'],
      ['#F1C232', 'COLORPICKER.DARK_YELLOW_1'],
      ['#6AA84F', 'COLORPICKER.DARK_GREEN_1'],
      ['#45818E', 'COLORPICKER.DARK_CYAN_1'],
      ['#3C78D8', 'COLORPICKER.DARK_CORNFLOWER_BLUE_1'],
      ['#3D85C6', 'COLORPICKER.DARK_BLUE_1'],
      ['#674EA7', 'COLORPICKER.DARK_PURPLE_1'],
      ['#A64D79', 'COLORPICKER.DARK_MAGENTA_1'],

      ['#85200C', 'COLORPICKER.DARK_RED_BERRY_2'],
      ['#990000', 'COLORPICKER.DARK_RED_2'],
      ['#B45F06', 'COLORPICKER.DARK_ORANGE_2'],
      ['#BF9000', 'COLORPICKER.DARK_YELLOW_2'],
      ['#38761D', 'COLORPICKER.DARK_GREEN_2'],
      ['#134F5C', 'COLORPICKER.DARK_CYAN_2'],
      ['#1155CC', 'COLORPICKER.DARK_CORNFLOWER_BLUE_2'],
      ['#0B5394', 'COLORPICKER.DARK_BLUE_2'],
      ['#351C75', 'COLORPICKER.DARK_PURPLE_2'],
      ['#741B47', 'COLORPICKER.DARK_MAGENTA_2'],

      ['#5B0F00', 'COLORPICKER.DARK_RED_BERRY_3'],
      ['#660000', 'COLORPICKER.DARK_RED_3'],
      ['#783F04', 'COLORPICKER.DARK_ORANGE_3'],
      ['#7F6000', 'COLORPICKER.DARK_YELLOW_3'],
      ['#274E13', 'COLORPICKER.DARK_GREEN_3'],
      ['#0C343D', 'COLORPICKER.DARK_CYAN_3'],
      ['#1C4587', 'COLORPICKER.DARK_CORNFLOWER_BLUE_3'],
      ['#073763', 'COLORPICKER.DARK_BLUE_3'],
      ['#20124D', 'COLORPICKER.DARK_PURPLE_3'],
      ['#4C1130', 'COLORPICKER.DARK_MAGENTA_3']
  ];
  /**
   * Input property `zDepth` (`zDepth`) configuring z depth (default: `1`).
   * @zh 外层卡片的阴影层级。
   * @zh 外层卡片的阴影层级。
   */
  @Input() zDepth: zDepth = 1;
  /**
   * Input property `radius` (`number`) configuring radius (default: `1`).
   * @zh 外层卡片的圆角半径。
   * @zh 外层卡片的圆角半径。
   */
  @Input() radius = 1;
  /**
   * Input property `background` (`string`) configuring background (default: `'#fff'`).
   * @zh 外层卡片的背景颜色。
   * @zh 外层卡片的背景颜色。
   */
  @Input() background = '#fff';
  /**
   * Property `dataversion` (`number`) storing dataversion (default: `0`).
   * @zh 已同步的自定义颜色版本号，用于检测 `customService` 是否有新的自定义颜色。
   * @zh 已同步的自定义颜色版本号，用于检测 `customService` 是否有新的自定义颜色。
   */
  dataversion=0;
  /**
   * Creates an instance of `GoogColorPickerComponent` and initializes its dependencies and internal state.
   * @zh 创建 `GoogColorPickerComponent` 实例，并初始化其依赖项与内部状态。
   * @param changeDetectionRef - Injected or initial change detection ref (`ChangeDetectorRef`) / 注入或传入的变更变更检测引用（`ChangeDetectorRef`）
   * @param dialogService - Injected or initial dialog service (`DialogService`) / 注入或传入的对话框服务（`DialogService`）
   * @param customService - Injected or initial custom service (`GoogleColorService`) / 注入或传入的自定义服务（`GoogleColorService`）
   */
  constructor(
    protected changeDetectionRef: ChangeDetectorRef,
    private dialogService: DialogService,
    private customService: GoogleColorService
  ) {
    super();
    this.customcolors=customService.customcolors;
    this.dataversion=customService.version;
  }

  /**
   * @hidden Re-renders when `customService`'s custom color list has been updated externally.
   * @zh 内部使用，当 `customService` 的自定义颜色列表被外部更新时重新渲染。
   */
  ngAfterViewChecked() {
    if(this.dataversion<this.customService.version){
      this.dataversion=this.customService.version;
      this.changeDetectionRef.detectChanges();
    }
  }
  /**
   * @hidden Applies a swatch click as the new color.
   * @zh 内部使用，将色块点击的颜色应用为新颜色。
   */
  handleBlockChange({ hex, $event }) {
    if (isValidHex(hex)) {
      this.handleChange({ hex, source: 'hex' }, $event);
    }else{
      this.handleChange(hex, $event);
    }
  }
  /**
   * @hidden Forwards a child component's change to `handleChange`.
   * @zh 内部使用，将子组件的变化转发给 `handleChange`。
   */
  handleValueChange({ data, $event }) {
    this.handleChange(data, $event);
  }
  /**
   * Opens a dialog to pick and add a new custom color to `customService`.
   * @zh 打开一个对话框以选择并向 `customService` 添加一个新的自定义颜色。
   */
  addCustom($event){
    this.dialogService.open(SketchDialogComponent, {
      width: '270px',
      height: '430px',

    }).afterClosed().subscribe((result) => {
      if(result){
        this.customService.addCustom(result);
        this.handleBlockChange({hex:result,$event});
        this.changeDetectionRef.detectChanges();
      }
    });
  }
}

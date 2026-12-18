/**
 * @fileoverview Module `src/common/colorpicker/components/google/google-color.module.ts` providing google color module definitions and implementation.
 * @zh 模块文件 `src/common/colorpicker/components/google/google-color.module.ts`，提供google颜色模块相关的定义与实现。
 */

import { CommonModule } from '@angular/common';
import { NgModule, Optional } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

import {  EditableInputModule,  RaisedModule,  SwatchModule,} from '@dotos1/dui/common/colorpicker/common';
import { Dui } from '@dotos1/dui/core';
import { TranslateModule, TranslationService } from '@dotos1/dui/translator';
import { GoogColorComponent } from './google-color.component';

import { GoogColorPickerComponent } from './google.component';
import { GoogleColorService } from './google-color.services';

/**
 * Angular module `GoogColorModule` declaring and exporting goog color module components, directives, pipes, and providers.
 * @zh Angular 模块 `GoogColorModule`，声明并导出Goog颜色模块相关的组件、指令、管道与服务提供者。
 */
@NgModule({
  declarations: [
    GoogColorPickerComponent,
    GoogColorComponent
  ],
  exports: [GoogColorPickerComponent, GoogColorComponent],
  imports: [CommonModule, MatButtonModule, MatIconModule, EditableInputModule, SwatchModule, RaisedModule, TranslateModule],
  providers: [
    GoogleColorService
  ]
})
export class GoogColorModule {
  /**
   * Property `entryComponents` (`(typeof GoogColorPickerComponent | typeof GoogColorComponent)[]`) storing entry components.
   * @zh 属性 `entryComponents`（类型：`(typeof GoogColorPickerComponent | typeof GoogColorComponent)[]`），用于存储或配置条目组件列表。
   */
  entryComponents = [
    GoogColorPickerComponent,
      GoogColorComponent];
  /**
   * Creates an instance of `GoogColorModule` and initializes its dependencies and internal state.
   * @zh 创建 `GoogColorModule` 实例，并初始化其依赖项与内部状态。
   * @param translateService - Optional injected translation service (`TranslationService`) / 可选注入的翻译服务（`TranslationService`）
   */
  constructor(@Optional() translateService?: TranslationService) {
    translateService?.addTranslationFolder('dui', 'i18n');
    Dui.registerComponentFactory(this.entryComponents);
  }
 }

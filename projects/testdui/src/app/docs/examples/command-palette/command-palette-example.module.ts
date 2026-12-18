/**
 * @fileoverview Module `projects/testdui/src/app/docs/examples/command-palette/command-palette-example.module.ts` providing command palette example module definitions and implementation.
 * @zh 模块文件 `projects/testdui/src/app/docs/examples/command-palette/command-palette-example.module.ts`，提供命令调色板example模块相关的定义与实现。
 */

import { CommonModule } from '@angular/common';
import { Component, NgModule, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { CommandPaletteModule, CommandPaletteService } from '@dotos1/dui/ux/command-palette';
import { TranslateModule, TranslationService } from '@dotos1/dui/translator';
import { HighlightModule } from '@dotos1/dui/ux/highlight';

/**
 * Angular component `CommandPaletteExampleComponent` (selector: 'app-command-palette-example') providing command palette example component presentation and interaction in `projects/testdui/src/app/docs/examples/command-palette`.
 * @zh Angular 组件 `CommandPaletteExampleComponent`（selector: 'app-command-palette-example'），提供命令调色板Example组件的视图渲染与交互逻辑（位于 `projects/testdui/src/app/docs/examples/command-palette`）。
 */
@Component({
  selector: 'app-command-palette-example',
  template: `
    <h2>{{ 'EXAMPLES.COMMAND_PALETTE.TITLE' | translate }}</h2>
    <p>{{ 'EXAMPLES.COMMAND_PALETTE.HINT' | translate }}</p>
    <p style="margin-top:12px;">{{ 'EXAMPLES.COMMAND_PALETTE.LAST_EXECUTED' | translate }}{{ (lastAction || 'EXAMPLES.COMMAND_PALETTE.NOT_EXECUTED') | translate }}</p>

    <h3>{{ 'EXAMPLES.COMMON.EXAMPLE_CODE' | translate }}</h3>
    <dui-highlight [content]="exampleSource" [codeLang]="'typescript'" [copyCodeToClipboard]="true"></dui-highlight>
  `,
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Default,
})
export class CommandPaletteExampleComponent implements OnInit {
  /**
   * Property `lastAction` (`string`) storing last action (default: `''`).
   * @zh 属性 `lastAction`（类型：`string`），用于存储或配置末尾动作（默认值：`''`）。
   */
  lastAction = '';

  /**
   * Property `exampleSource` (`string`) storing example source.
   * @zh 属性 `exampleSource`（类型：`string`），用于存储或配置example源。
   */
  readonly exampleSource = `constructor(private cmdPalette: CommandPaletteService) {}

ngOnInit(): void {
  this.cmdPalette.init();
  this.cmdPalette.addGroups([
    {
      title: '操作',
      items: [
        { text: '新建文件', callback: () => this.newFile() },
        { text: '保存', callback: () => this.save() },
        { text: '打开 Angular 官网', href: 'https://angular.dev' },
      ],
    },
  ]);
}`;

  /**
   * Creates an instance of `CommandPaletteExampleComponent` and initializes its dependencies and internal state.
   * @zh 创建 `CommandPaletteExampleComponent` 实例，并初始化其依赖项与内部状态。
   * @param cmdPalette - Injected or initial cmd palette (`CommandPaletteService`) / 注入或传入的cmd调色板（`CommandPaletteService`）
   * @param translation - Injected translation service (`TranslationService`) / 注入的翻译服务（`TranslationService`）
   */
  constructor(
    private cmdPalette: CommandPaletteService,
    private translation: TranslationService
  ) {}

  /**
   * Angular lifecycle hook invoked once after component or directive inputs are initialized.
   * @zh Angular 生命周期钩子：在组件或指令的输入属性初始化完成后调用一次。
   */
  ngOnInit(): void {
    this.cmdPalette.init();
    this.cmdPalette.addGroups([
      {
        title: this.translation.instant('EXAMPLES.COMMAND_PALETTE.GROUP_ACTIONS'),
        items: [
          { text: this.translation.instant('EXAMPLES.COMMAND_PALETTE.NEW_FILE'), callback: () => (this.lastAction = 'EXAMPLES.COMMAND_PALETTE.NEW_FILE') },
          { text: this.translation.instant('EXAMPLES.COMMAND_PALETTE.SAVE'), callback: () => (this.lastAction = 'EXAMPLES.COMMAND_PALETTE.SAVE') },
          { text: this.translation.instant('EXAMPLES.COMMAND_PALETTE.OPEN_ANGULAR'), href: 'https://angular.dev' },
        ],
      },
    ] as any);
  }
}

/**
 * Constant/variable `routes` defining routes in `projects/testdui/src/app/docs/examples/command-palette`.
 * @zh 常量/变量 `routes`，定义 `projects/testdui/src/app/docs/examples/command-palette` 中的routes。
 */
const routes: Routes = [{ path: '', component: CommandPaletteExampleComponent }];

/**
 * Angular module `CommandPaletteExampleModule` declaring and exporting command palette example module components, directives, pipes, and providers.
 * @zh Angular 模块 `CommandPaletteExampleModule`，声明并导出命令调色板Example模块相关的组件、指令、管道与服务提供者。
 */
@NgModule({
  declarations: [CommandPaletteExampleComponent],
  imports: [CommonModule, CommandPaletteModule, TranslateModule, HighlightModule, RouterModule.forChild(routes)],
})
export class CommandPaletteExampleModule {}

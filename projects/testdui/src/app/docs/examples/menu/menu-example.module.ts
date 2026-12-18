/**
 * @fileoverview Module `projects/testdui/src/app/docs/examples/menu/menu-example.module.ts` providing menu example module definitions and implementation.
 * @zh 模块文件 `projects/testdui/src/app/docs/examples/menu/menu-example.module.ts`，提供菜单example模块相关的定义与实现。
 */

import { CommonModule } from '@angular/common';
import { Component, NgModule, ChangeDetectionStrategy } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { MenuModule } from '@dotos1/dui/ui/menu';
import { TranslateModule } from '@dotos1/dui/translator';
import { HighlightModule } from '@dotos1/dui/ux/highlight';

/**
 * Angular component `MenuExampleComponent` (selector: 'app-menu-example') providing menu example component presentation and interaction in `projects/testdui/src/app/docs/examples/menu`.
 * @zh Angular 组件 `MenuExampleComponent`（selector: 'app-menu-example'），提供菜单Example组件的视图渲染与交互逻辑（位于 `projects/testdui/src/app/docs/examples/menu`）。
 */
@Component({
  selector: 'app-menu-example',
  template: `
    <h2>{{ 'EXAMPLES.MENU.TITLE' | translate }}</h2>
    <dui-menu-bar [items]="items"></dui-menu-bar>
    <p style="margin-top:12px;">{{ 'EXAMPLES.COMMON.LAST_CLICKED' | translate }}{{ (lastAction || 'EXAMPLES.COMMON.NOT_CLICKED') | translate }}</p>

    <h3>{{ 'EXAMPLES.COMMON.EXAMPLE_CODE' | translate }}</h3>
    <dui-highlight [content]="exampleSource" [codeLang]="'typescript'" [copyCodeToClipboard]="true"></dui-highlight>
  `,
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Default,
})
export class MenuExampleComponent {
  /**
   * Property `lastAction` (`string`) storing last action (default: `''`).
   * @zh 属性 `lastAction`（类型：`string`），用于存储或配置末尾动作（默认值：`''`）。
   */
  lastAction = '';
  /**
   * Property `items` (`any[]`) storing items.
   * @zh 属性 `items`（类型：`any[]`），用于存储或配置条目列表。
   */
  items = [
    {
      title: 'EXAMPLES.MENU.FILE',
      children: [
        { title: 'EXAMPLES.MENU.NEW', handler: () => (this.lastAction = 'EXAMPLES.MENU.NEW') },
        { title: 'EXAMPLES.MENU.OPEN', handler: () => (this.lastAction = 'EXAMPLES.MENU.OPEN') },
        { type: 'divider' },
        { title: 'EXAMPLES.MENU.EXIT', handler: () => (this.lastAction = 'EXAMPLES.MENU.EXIT') },
      ],
    },
    {
      title: 'EXAMPLES.COMMON.EDIT',
      children: [
        { title: 'EXAMPLES.MENU.UNDO', handler: () => (this.lastAction = 'EXAMPLES.MENU.UNDO') },
        { title: 'EXAMPLES.MENU.REDO', handler: () => (this.lastAction = 'EXAMPLES.MENU.REDO') },
      ],
    },
  ];

  /**
   * Property `exampleSource` (`string`) storing example source.
   * @zh 属性 `exampleSource`（类型：`string`），用于存储或配置example源。
   */
  readonly exampleSource = `<dui-menu-bar [items]="items"></dui-menu-bar>

items = [
  {
    title: '文件',
    children: [
      { title: '新建', handler: () => this.newFile() },
      { title: '打开', handler: () => this.open() },
      { type: 'divider' },
      { title: '退出', handler: () => this.quit() },
    ],
  },
];`;
}

/**
 * Constant/variable `routes` defining routes in `projects/testdui/src/app/docs/examples/menu`.
 * @zh 常量/变量 `routes`，定义 `projects/testdui/src/app/docs/examples/menu` 中的routes。
 */
const routes: Routes = [{ path: '', component: MenuExampleComponent }];

/**
 * Angular module `MenuExampleModule` declaring and exporting menu example module components, directives, pipes, and providers.
 * @zh Angular 模块 `MenuExampleModule`，声明并导出菜单Example模块相关的组件、指令、管道与服务提供者。
 */
@NgModule({
  declarations: [MenuExampleComponent],
  imports: [CommonModule, MenuModule, TranslateModule, HighlightModule, RouterModule.forChild(routes)],
})
export class MenuExampleModule {}

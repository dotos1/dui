/**
 * @fileoverview Module `projects/testdui/src/app/docs/examples/context-menu/context-menu-example.module.ts` providing context menu example module definitions and implementation.
 * @zh 模块文件 `projects/testdui/src/app/docs/examples/context-menu/context-menu-example.module.ts`，提供上下文菜单example模块相关的定义与实现。
 */

import { CommonModule } from '@angular/common';
import { Component, NgModule, ChangeDetectionStrategy } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ContextMenuModule, ContextMenuService } from '@dotos1/dui/ui/context-menu';
import { TranslateModule } from '@dotos1/dui/translator';
import { HighlightModule } from '@dotos1/dui/ux/highlight';

/**
 * Angular component `ContextMenuExampleComponent` (selector: 'app-context-menu-example') providing context menu example component presentation and interaction in `projects/testdui/src/app/docs/examples/context-menu`.
 * @zh Angular 组件 `ContextMenuExampleComponent`（selector: 'app-context-menu-example'），提供上下文菜单Example组件的视图渲染与交互逻辑（位于 `projects/testdui/src/app/docs/examples/context-menu`）。
 */
@Component({
  selector: 'app-context-menu-example',
  template: `
    <h2>{{ 'EXAMPLES.CONTEXT_MENU.TITLE' | translate }}</h2>
    <div
      (contextmenu)="onContextMenu($event)"
      style="width:100%; height:160px; border:1px dashed rgba(0,0,0,.3); border-radius:4px; display:flex; align-items:center; justify-content:center;">
      {{ 'EXAMPLES.CONTEXT_MENU.HINT' | translate }}
    </div>
    <p style="margin-top:12px;">{{ 'EXAMPLES.COMMON.LAST_SELECTED' | translate }}{{ (lastAction || 'EXAMPLES.COMMON.NOT_OPERATED') | translate }}</p>

    <h3>{{ 'EXAMPLES.COMMON.EXAMPLE_CODE' | translate }}</h3>
    <dui-highlight [content]="exampleSource" [codeLang]="'typescript'" [copyCodeToClipboard]="true"></dui-highlight>
  `,
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Default,
})
export class ContextMenuExampleComponent {
  /**
   * Property `lastAction` (`string`) storing last action (default: `''`).
   * @zh 属性 `lastAction`（类型：`string`），用于存储或配置末尾动作（默认值：`''`）。
   */
  lastAction = '';

  /**
   * Property `exampleSource` (`string`) storing example source.
   * @zh 属性 `exampleSource`（类型：`string`），用于存储或配置example源。
   */
  readonly exampleSource = `<div (contextmenu)="onContextMenu($event)">在此区域内点击鼠标右键</div>

constructor(private contextMenuService: ContextMenuService) {}

onContextMenu(event: MouseEvent): void {
  event.preventDefault();
  this.contextMenuService.open({
    source: event,
    children: [
      { title: '复制', handler: () => this.copy() },
      { title: '粘贴', handler: () => this.paste() },
      { type: 'divider' },
      { title: '删除', handler: () => this.remove() },
    ],
  });
}`;

  /**
   * Creates an instance of `ContextMenuExampleComponent` and initializes its dependencies and internal state.
   * @zh 创建 `ContextMenuExampleComponent` 实例，并初始化其依赖项与内部状态。
   * @param contextMenuService - Injected or initial context menu service (`ContextMenuService`) / 注入或传入的上下文菜单服务（`ContextMenuService`）
   */
  constructor(private contextMenuService: ContextMenuService) {}

  /**
   * Executes `onContextMenu` to handle on context menu.
   * @zh 执行 `onContextMenu`，用于当上下文菜单。
   * @param event - event parameter (`MouseEvent`) / 事件参数（`MouseEvent`）
   */
  onContextMenu(event: MouseEvent): void {
    event.preventDefault();
    this.contextMenuService.open({
      source: event,
      children: [
        { title: 'EXAMPLES.CONTEXT_MENU.COPY', handler: () => (this.lastAction = 'EXAMPLES.CONTEXT_MENU.COPY') } as any,
        { title: 'EXAMPLES.CONTEXT_MENU.PASTE', handler: () => (this.lastAction = 'EXAMPLES.CONTEXT_MENU.PASTE') } as any,
        { type: 'divider' } as any,
        { title: 'EXAMPLES.COMMON.DELETE', handler: () => (this.lastAction = 'EXAMPLES.COMMON.DELETE') } as any,
      ],
    });
  }
}

/**
 * Constant/variable `routes` defining routes in `projects/testdui/src/app/docs/examples/context-menu`.
 * @zh 常量/变量 `routes`，定义 `projects/testdui/src/app/docs/examples/context-menu` 中的routes。
 */
const routes: Routes = [{ path: '', component: ContextMenuExampleComponent }];

/**
 * Angular module `ContextMenuExampleModule` declaring and exporting context menu example module components, directives, pipes, and providers.
 * @zh Angular 模块 `ContextMenuExampleModule`，声明并导出上下文菜单Example模块相关的组件、指令、管道与服务提供者。
 */
@NgModule({
  declarations: [ContextMenuExampleComponent],
  imports: [CommonModule, ContextMenuModule, TranslateModule, HighlightModule, RouterModule.forChild(routes)],
})
export class ContextMenuExampleModule {}

/**
 * @fileoverview Module `src/common/toastr/overlay/overlay.ts` providing overlay definitions and implementation.
 * @zh 模块文件 `src/common/toastr/overlay/overlay.ts`，提供浮层相关的定义与实现。
 */

import { DOCUMENT } from '@angular/common';
import { ApplicationRef, inject, Injectable } from '@angular/core';

import { DomPortalHost } from '../portal/dom-portal-host';
import { ToastContainerDirective } from '../toastr/toast.directive';
import { OverlayContainer } from './overlay-container';
import { OverlayRef } from './overlay-ref';


/**
 * Injectable Angular service `Overlay` managing overlay state and operations in `src/common/toastr/overlay`.
 * @zh 可注入的 Angular 服务 `Overlay`，管理 `src/common/toastr/overlay` 中的浮层状态与业务操作。
 */
@Injectable({ providedIn: 'root' })
export class Overlay {
  /**
   * Property `_overlayContainer` (`OverlayContainer`) storing overlay container (default: `inject(OverlayContainer)`).
   * @zh 属性 `_overlayContainer`（类型：`OverlayContainer`），用于存储或配置浮层容器（默认值：`inject(OverlayContainer)`）。
   */
  private _overlayContainer = inject(OverlayContainer);
  /**
   * Property `_appRef` (`ApplicationRef`) storing app ref (default: `inject(ApplicationRef)`).
   * @zh 属性 `_appRef`（类型：`ApplicationRef`），用于存储或配置app引用（默认值：`inject(ApplicationRef)`）。
   */
  private _appRef = inject(ApplicationRef);
  /**
   * Property `_document` (`Document`) storing document (default: `inject(DOCUMENT)`).
   * @zh 属性 `_document`（类型：`Document`），用于存储或配置文档对象（默认值：`inject(DOCUMENT)`）。
   */
  private _document = inject(DOCUMENT);

  // Namespace panes for the default global overlay container
  /**
   * Property `_defaultPaneElements` (`Record<string, HTMLElement>`) storing default pane elements (default: `{}`).
   * @zh 属性 `_defaultPaneElements`（类型：`Record<string, HTMLElement>`），用于存储默认全局容器的窗格元素集合（默认值：`{}`）。
   */
  private _defaultPaneElements: Record<string, HTMLElement> = {};

  // Namespace panes by custom overlay container without strongly retaining destroyed directives
  /**
   * Property `_paneElements` (`WeakMap<ToastContainerDirective, Record<string, HTMLElement>>`) storing pane elements (default: `new WeakMap()`).
   * @zh 属性 `_paneElements`（类型：`WeakMap<ToastContainerDirective, Record<string, HTMLElement>>`），用于按自定义容器弱引用存储窗格元素集合（默认值：`new WeakMap()`）。
   */
  private _paneElements: WeakMap<ToastContainerDirective, Record<string, HTMLElement>> = new WeakMap();


  /**
   * Creates a new `OverlayRef` backed by the pane element for the given position class
   * (and optional custom container).
   * @zh 为给定的定位样式类（及可选的自定义容器）创建一个新的、以对应面板元素为载体的 `OverlayRef`。
   */
  create(positionClass?: string, overlayContainer?: ToastContainerDirective): OverlayRef {
    const pane = this.getPaneElement(positionClass, overlayContainer);
    if (!overlayContainer) {
      this._overlayContainer.bringToFront();
    }
    return this._createOverlayRef(pane);
  }

  /**
   * Returns (creating if necessary) the pane element for the given position class within
   * the given (or default) overlay container.
   * @zh 返回（必要时创建）给定定位样式类在指定（或默认）覆盖层容器内的面板元素。
   */
  getPaneElement(
    positionClass: string = '',
    overlayContainer?: ToastContainerDirective,
  ): HTMLElement {
    if (!overlayContainer) {
      if (!this._defaultPaneElements[positionClass]) {
        this._defaultPaneElements[positionClass] = this._createPaneElement(positionClass);
      }
      return this._defaultPaneElements[positionClass];
    }

    let containerPanes = this._paneElements.get(overlayContainer);
    if (!containerPanes) {
      containerPanes = {};
      this._paneElements.set(overlayContainer, containerPanes);
    }

    if (!containerPanes[positionClass]) {
      containerPanes[positionClass] = this._createPaneElement(positionClass, overlayContainer);
    }

    return containerPanes[positionClass];
  }

  /**
   * Creates the DOM element for an overlay and appends it to the overlay container.
   * @returns Newly-created pane element

   * @zh 执行 `_createPaneElement`，用于创建窗格元素。
   */
  private _createPaneElement(
    positionClass: string,
    overlayContainer?: ToastContainerDirective,
  ): HTMLElement {
    const pane = this._document.createElement('div');

    pane.id = 'toast-container';
    if (positionClass) {
      pane.classList.add(positionClass);
    }
    pane.classList.add('toast-container');

    if (!overlayContainer) {
      this._overlayContainer.getContainerElement().appendChild(pane);
    } else {
      overlayContainer.getContainerElement().appendChild(pane);
    }

    return pane;
  }


  /**
   * Executes `_createPortalHost` to handle create portal host.
   * @zh 执行 `_createPortalHost`，用于创建传送门容器宿主。
   * @param pane - pane parameter (`HTMLElement`) / 窗格参数（`HTMLElement`）
   * @returns Result of type `DomPortalHost` / 类型为 `DomPortalHost` 的返回值
   */
  private _createPortalHost(pane: HTMLElement): DomPortalHost {
    return new DomPortalHost(pane, this._appRef);
  }


  /**
   * Executes `_createOverlayRef` to handle create overlay ref.
   * @zh 执行 `_createOverlayRef`，用于创建浮层引用。
   * @param pane - pane parameter (`HTMLElement`) / 窗格参数（`HTMLElement`）
   * @returns Result of type `OverlayRef` / 类型为 `OverlayRef` 的返回值
   */
  private _createOverlayRef(pane: HTMLElement): OverlayRef {
    return new OverlayRef(this._createPortalHost(pane));
  }
}

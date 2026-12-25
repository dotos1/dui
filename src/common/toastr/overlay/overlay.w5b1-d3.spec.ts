/**
 * @fileoverview Regression tests for Overlay WeakMap pane storage avoiding ToastContainerDirective leaks (W5B1-D3 / T3_ts_dui-S08-09).
 * @zh Overlay 使用 WeakMap 存储自定义容器窗格以避免 DOM 泄漏的回归测试（W5B1-D3 / T3_ts_dui-S08-09）。
 */

import { ElementRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ToastContainerDirective } from '../toastr/toast.directive';
import { Overlay } from './overlay';
import { OverlayContainer } from './overlay-container';

describe('Overlay (W5B1-D3 / T3_ts_dui-S08-09)', () => {
  let overlay: Overlay;
  let overlayContainer: OverlayContainer;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    overlay = TestBed.inject(Overlay);
    overlayContainer = TestBed.inject(OverlayContainer);
  });

  afterEach(() => {
    overlayContainer.ngOnDestroy();
    TestBed.resetTestingModule();
  });

  it('stores custom ToastContainerDirective pane mappings in a WeakMap instead of a strong Map', () => {
    const paneMap: unknown = Reflect.get(overlay, '_paneElements');
    expect(paneMap instanceof WeakMap).toBe(true);
    expect(paneMap instanceof Map).toBe(false);
  });

  it('creates and caches panes for both custom ToastContainerDirective and default global container', () => {
    const customHost = document.createElement('div');
    const customDir = new ToastContainerDirective(new ElementRef(customHost));

    const customPane1 = overlay.getPaneElement('toast-top-right', customDir);
    const customPane2 = overlay.getPaneElement('toast-top-right', customDir);
    expect(customPane1).toBe(customPane2);
    expect(customHost.contains(customPane1)).toBe(true);
    expect(customPane1.classList.contains('toast-top-right')).toBe(true);
    expect(customPane1.classList.contains('toast-container')).toBe(true);

    // Default global container (undefined overlayContainer) works cleanly without WeakMap key errors
    const defaultPane1 = overlay.getPaneElement('toast-bottom-left');
    const defaultPane2 = overlay.getPaneElement('toast-bottom-left');
    expect(defaultPane1).toBe(defaultPane2);
    expect(overlayContainer.getContainerElement().contains(defaultPane1)).toBe(true);
    expect(defaultPane1).not.toBe(customPane1);

    // Empty positionClass does not throw DOMException
    expect(() => overlay.getPaneElement('', customDir)).not.toThrow();
  });
});

/**
 * @fileoverview Regression tests for ColorPickerField (Wave 5B-1 Batch D7, Item T3_ts_dui-S13-11).
 * @zh ColorPickerField 回归测试（Wave 5B-1 Batch D7，缺陷 T3_ts_dui-S13-11）。
 */

import { ComponentPortal } from '@angular/cdk/portal';
import { EventEmitter } from '@angular/core';
import { FormControl } from '@angular/forms';
import { Subject } from 'rxjs';
import {
  ChromeComponent,
  CompactComponent,
  GithubComponent,
  SketchComponent,
} from '@dotos1/dui/common/colorpicker/components';
import { ColorPickerContent } from './color-picker.content';
import { ColorPickerField } from './color-picker.field';

interface MockDialogInstance {
  host?: unknown;
  params?: Record<string, unknown>;
}

interface MockDialogRef {
  componentInstance: MockDialogInstance;
  afterClosed: () => Subject<void>;
  close: jasmine.Spy;
}

interface MockPopupRef {
  hasAttached: jasmine.Spy;
  attach: jasmine.Spy;
  detach: jasmine.Spy;
  updatePosition: jasmine.Spy;
  backdropClick: () => Subject<MouseEvent>;
  dispose: jasmine.Spy;
}

interface ColorPickerHarness {
  field: Record<string, unknown>;
  colorType: 'sketch' | 'chrome' | 'compact' | 'github' | 'material';
  opened: boolean;
  disabled: boolean;
  value: string | null;
  _selected: string | null;
  _portal: ComponentPortal<unknown> | null;
  _dialogRef: MockDialogRef | null;
  _popupRef: MockPopupRef | null;
  _dialogService: { open: jasmine.Spy };
  _overlay: { create: jasmine.Spy };
  _ngZone: { onStable: Subject<void> };
  _viewContainerRef: Record<string, unknown>;
  _dir: { value: string };
  _document: Document;
  openedStream: EventEmitter<unknown>;
  closedStream: EventEmitter<unknown>;
  selectedChanged: EventEmitter<unknown>;
  open(): void;
  close(): void;
  clear(): void;
  _selectAndClose(val: string): void;
}

function createColorPickerHarness(fieldOverrides: Record<string, unknown> = {}): {
  comp: ColorPickerHarness;
  control: FormControl<string | null>;
  popupRef: MockPopupRef;
  dialogClosed$: Subject<void>;
  dialogRef: MockDialogRef;
} {
  const control = new FormControl<string | null>('#112233');
  const dialogClosed$ = new Subject<void>();
  const dialogRef: MockDialogRef = {
    componentInstance: {},
    afterClosed: () => dialogClosed$,
    close: jasmine.createSpy('dialogClose'),
  };

  let attached = false;
  const popupRef: MockPopupRef = {
    hasAttached: jasmine.createSpy('hasAttached').and.callFake(() => attached),
    attach: jasmine.createSpy('attach').and.callFake(() => {
      attached = true;
      return { instance: {} };
    }),
    detach: jasmine.createSpy('detach').and.callFake(() => {
      attached = false;
    }),
    updatePosition: jasmine.createSpy('updatePosition'),
    backdropClick: () => new Subject<MouseEvent>(),
    dispose: jasmine.createSpy('dispose'),
  };

  const comp: ColorPickerHarness = Object.create(ColorPickerField.prototype);
  comp.colorType = 'sketch';
  comp.opened = false;
  comp._portal = null;
  comp._dialogRef = null;
  comp._popupRef = popupRef;
  comp._dialogService = { open: jasmine.createSpy('dialogOpen').and.returnValue(dialogRef) };
  comp._overlay = { create: jasmine.createSpy('overlayCreate').and.returnValue(popupRef) };
  comp._ngZone = { onStable: new Subject<void>() };
  comp._viewContainerRef = {};
  comp._dir = { value: 'ltr' };
  comp._document = document;
  comp.openedStream = new EventEmitter<unknown>();
  comp.closedStream = new EventEmitter<unknown>();
  comp.selectedChanged = new EventEmitter<unknown>();
  comp.field = {
    formControl: control,
    disabled: false,
    touchUi: false,
    ...fieldOverrides,
  };
  return { comp, control, popupRef, dialogClosed$, dialogRef };
}

describe('ColorPickerField (Wave 5B-1 D7 / T3_ts_dui-S13-11)', () => {
  it('blocks open() and clear() when field is disabled or formControl is disabled', () => {
    const { comp, control, popupRef } = createColorPickerHarness({ disabled: true });
    comp.open();
    expect(comp.opened).toBe(false);
    expect(popupRef.attach).not.toHaveBeenCalled();
    expect(comp._dialogService.open).not.toHaveBeenCalled();

    comp.clear();
    expect(control.value).toBe('#112233');

    const ctrlDisabled = createColorPickerHarness({ disabled: false });
    ctrlDisabled.control.disable();
    ctrlDisabled.comp.open();
    expect(ctrlDisabled.comp.opened).toBe(false);
    expect(ctrlDisabled.popupRef.attach).not.toHaveBeenCalled();
    ctrlDisabled.comp.clear();
    expect(ctrlDisabled.control.value).toBe('#112233');
  });

  it('does not re-open when already opened', () => {
    const { comp, popupRef } = createColorPickerHarness();
    comp.open();
    expect(comp.opened).toBe(true);
    expect(popupRef.attach).toHaveBeenCalledTimes(1);

    comp.open();
    expect(popupRef.attach).toHaveBeenCalledTimes(1);
  });

  it('opens via DialogService in touchUi mode without crashing and closes when dialog finishes', () => {
    const { comp, dialogRef, dialogClosed$ } = createColorPickerHarness({
      touchUi: true,
      colorType: 'chrome',
    });

    expect(() => comp.open()).not.toThrow();
    expect(comp.opened).toBe(true);
    expect(comp._dialogService.open).toHaveBeenCalledTimes(1);
    expect(comp._dialogService.open.calls.mostRecent().args[0]).toBe(ChromeComponent);
    expect(dialogRef.componentInstance.host).toBe(comp);
    expect(dialogRef.componentInstance.params).toEqual({ value: '#112233' });

    dialogClosed$.next();
    expect(comp.opened).toBe(false);
  });

  it('handles null/undefined field assignment safely and resets portal when colorType changes', () => {
    const { comp, control } = createColorPickerHarness({ colorType: 'sketch' });
    comp.open();
    expect(comp._portal?.component).toBe(SketchComponent);
    comp.close();

    expect(() => {
      comp.field = null as never;
    }).not.toThrow();

    comp.field = { formControl: control, colorType: 'github' };
    expect(comp.colorType).toBe('github');
    expect(comp._portal).toBeNull();

    comp.open();
    expect(comp._portal?.component).toBe(GithubComponent);
    comp.close();

    comp.field = { formControl: control, colorType: 'material' };
    comp.open();
    expect(comp._portal?.component).toBe(ColorPickerContent);
    comp.close();

    comp.field = { formControl: control, colorType: 'compact' };
    comp.open();
    expect(comp._portal?.component).toBe(CompactComponent);
  });

  it('取色过程中（拖动会连续触发 _selectAndClose）浮层保持打开，值随之更新', () => {
    const changeSpy = jasmine.createSpy('change');
    const { comp, control, popupRef } = createColorPickerHarness({ change: changeSpy });
    comp.open();
    expect(comp.opened).toBe(true);

    comp._selectAndClose('#ff5500');

    expect(control.value).toBe('#ff5500');
    expect(comp.field['inputValue']).toBe('#ff5500');
    expect(changeSpy).toHaveBeenCalledTimes(1);
    expect(changeSpy).toHaveBeenCalledWith(comp.field, '#ff5500');
    comp._selectAndClose('#ff6600');
    expect(control.value).toBe('#ff6600');
    expect(comp.opened).toBe(true);
    expect(popupRef.detach).not.toHaveBeenCalled();
    comp.close();
    expect(comp.opened).toBe(false);
  });
});

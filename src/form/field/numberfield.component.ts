/**
 * @fileoverview Module `src/form/field/numberfield.component.ts` providing numberfield component definitions and implementation.
 * @zh 模块文件 `src/form/field/numberfield.component.ts`，提供numberfield组件相关的定义与实现。
 */


import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, OnDestroy, ViewEncapsulation } from '@angular/core';
import { FormControl, TouchedChangeEvent } from '@angular/forms';
import { Dui } from '@dotos1/dui/core';
import { TranslateService } from '@dotos1/dui/translator';
import {isObjectLike}  from 'lodash-es';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { MatField } from '../base/mat.field';

/**
 * Normalized unit configuration used by `NumberFieldComponent`.
 * @zh 数字字段内部使用的规范化单位配置。
 */
export interface NormalizedUnit {
  /** Native unit id. @zh 原生单位 id。 */
  nativeUnit: string;
  /** Unit list. @zh 单位列表。 */
  units: { id: string; name: string; factor: number; offset: number }[];
}

/**
 * Normalizes the `unit` option of a number field. Accepts a string (`'m'`), an array of units
 * (strings or `{ id, name?, factor?, offset? }`), or the full `{ nativeUnit, units }` form.
 * Returns `null` when no usable unit is configured.
 * @zh 规范化数字字段的 `unit` 配置：支持字符串、单位数组（元素为字符串或对象）、完整的 `{ nativeUnit, units }`；无有效单位时返回 `null`。
 * @param unit - raw `unit` option / 原始 unit 配置
 */
export function normalizeUnit(unit: unknown): NormalizedUnit | null {
  if (unit === null || unit === undefined || unit === '' || unit === false) return null;
  const toItem = (u: unknown) => {
    if (typeof u === 'string' || typeof u === 'number') {
      return { id: String(u), name: String(u), factor: 1, offset: 0 };
    }
    if (isObjectLike(u)) {
      const o = u as Record<string, unknown>;
      const id = String(o['id'] ?? o['name'] ?? '');
      const rawFactor = o['factor'] === '' || o['factor'] === null || o['factor'] === undefined ? 1 : Number(o['factor']);
      const factor = Number.isFinite(rawFactor) && rawFactor !== 0 ? rawFactor : 1;
      const rawOffset = o['offset'] === '' || o['offset'] === null || o['offset'] === undefined ? 0 : Number(o['offset']);
      const offset = Number.isFinite(rawOffset) ? rawOffset : 0;
      return { id, name: String(o['name'] ?? id), factor, offset };
    }
    return null;
  };
  let nativeUnit: string | undefined;
  let rawUnits: unknown[];
  if (Array.isArray(unit)) {
    rawUnits = unit;
  } else if (isObjectLike(unit)) {
    const o = unit as Record<string, unknown>;
    nativeUnit = o['nativeUnit'] != null ? String(o['nativeUnit']) : undefined;
    rawUnits = Array.isArray(o['units']) ? (o['units'] as unknown[]) : [];
  } else {
    rawUnits = [unit];
  }
  const units = rawUnits.map(toItem).filter((u): u is NonNullable<ReturnType<typeof toItem>> => !!u && u.id !== '');
  if (nativeUnit === undefined) nativeUnit = units[0]?.id;
  if (nativeUnit === undefined) return null;
  if (!units.some(u => u.id === nativeUnit)) units.unshift({ id: nativeUnit, name: nativeUnit, factor: 1, offset: 0 });
  return { nativeUnit, units };
}

/**
 * Angular component `NumberFieldComponent` (selector: 'number-field') providing number field component presentation and interaction in `src/form/field`.
 * @zh Angular 组件 `NumberFieldComponent`（selector: 'number-field'），提供数字字段组件的视图渲染与交互逻辑（位于 `src/form/field`）。
 */
@Component({
  selector: 'number-field',
  templateUrl: './numberfield.component.html',
  styleUrls: ['./numberfield.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    hostID: 'number-field' + Math.random().toString(36).substring(2, 15),
  },
  standalone: false
})
export class NumberFieldComponent extends MatField implements AfterViewInit, OnDestroy {

  /**
   * Property `type` (`string`) storing type (default: `'number'`).
   * @zh 属性 `type`（类型：`string`），用于存储或配置类型（默认值：`'number'`）。
   */
  type: string = 'number';

  /**
   * Property `defaultUnit` (`string`) storing default unit (default: `''`).
   * @zh 属性 `defaultUnit`（类型：`string`），用于存储或配置默认Unit（默认值：`''`）。
   */
  defaultUnit='';

  /**
   * Property `currentUnit` (`string`) storing current unit (default: `''`).
   * @zh 属性 `currentUnit`（类型：`string`），用于存储或配置当前Unit（默认值：`''`）。
   */
  currentUnit='';

  /**
   * Property `units` (`{ id: string; name: string; factor: number; offset: number; }[]`) storing units (default: `[]`).
   * @zh 属性 `units`（类型：`{ id: string; name: string; factor: number; offset: number; }[]`），用于存储或配置units（默认值：`[]`）。
   */
  units: NormalizedUnit['units'] = [];

  /**
   * Normalized unit configuration (`null` when the field has no unit).
   * @zh 规范化后的单位配置（无单位时为 `null`）。
   */
  unitCfg: NormalizedUnit | null = null;

  /**
   * Internal display `FormControl` used when convertible units are configured so `<input>` holds the display-unit value while `field.formControl` always holds the native-unit value.
   * @zh 当配置了可换算单位时使用的内部展示 `FormControl`，确保输入框显示当前单位值而 `field.formControl` 始终保持原生单位值。
   */
  private _displayControl?: FormControl<number | string | null>;

  /**
   * Re-entrancy guard preventing circular updates between `_displayControl` and `field.formControl`.
   * @zh 防止 `_displayControl` 与 `field.formControl` 双向同步发生回环的重入标志。
   */
  private _syncing = false;

  /**
   * Lifecycle notifier used to tear down unit synchronization subscriptions on re-init or destroy.
   * @zh 在重新初始化或销毁时释放单位换算同步订阅的生命周期通知流。
   */
  private _unitDestroy$ = new Subject<void>();

  /**
   * Gets the control bound to the template `<input>` (`_displayControl` when unit conversion is active, otherwise `field.formControl`).
   * @zh 获取模板输入框绑定的表单控件（启用单位换算时为 `_displayControl`，否则为 `field.formControl`）。
   */
  get inputControl() {
    return this._displayControl ?? this.field.formControl;
  }

  /**
   * Gets the native-unit field value from `field.formControl`.
   * @zh 从 `field.formControl` 获取原生单位的字段值。
   */
  override get value() {
    return this.field.formControl?.value;
  }

  /**
   * Sets the native-unit field value on `field.formControl`.
   * @zh 向 `field.formControl` 设置原生单位的字段值。
   * @param value - New native-unit value (`unknown`) / 新的原生单位值（`unknown`）
   */
  override set value(value: unknown) {
    this.field.formControl?.patchValue(value);
  }

  /**
   * Creates an instance of `NumberFieldComponent` and initializes its dependencies and internal state.
   * @zh 创建 `NumberFieldComponent` 实例，并初始化其依赖项与内部状态。
   * @param _elementRef - Injected or initial element ref (`ElementRef<any>`) / 注入或传入的元素引用（`ElementRef<any>`）
   * @param translate - Injected or initial translate (`TranslateService`) / 注入或传入的翻译（`TranslateService`）
   */
  constructor(
    protected _elementRef: ElementRef,
    protected override translate: TranslateService
  ) {
    super(translate);
  }

  /**
   * Angular lifecycle hook invoked once after the component's view and child views are initialized.
   * @zh Angular 生命周期钩子：在组件视图及其子视图初始化完成后调用一次。
   */
  override ngAfterViewInit() {
    super.ngAfterViewInit()
    let val=this.field.formControl.value;
    if (isObjectLike(val) && val.text) {
      this._elementRef.nativeElement.children[0].value = val.text;
    }
  }

  /**
   * Executes `init` to handle init.
   * @zh 执行 `init`，用于初始化。
   */
  override init(): void {
    super.init();
    if (this.field.xtype=='number-field'&& this.field.min != undefined) {
      let minErrorText= this.field.minText?this.translate.instant(this.field.minText):this.translate.instant("FORM.MINTEXT");
      this.field.validation.messages['min'] = Dui.format(minErrorText, this.field.min);
    }
    if (this.field.xtype=='number-field'&& this.field.max != undefined) {
      let maxErrorText= this.field.maxText?this.translate.instant(this.field.maxText):this.translate.instant("FORM.MAXTEXT");
      this.field.validation.messages['max'] = Dui.format(maxErrorText, this.field.max);
    }
    this.unitCfg = normalizeUnit(this.field.unit);
    this._teardownUnitSync();
    if(this.unitCfg){
      this.defaultUnit=this.unitCfg.nativeUnit;
      this.currentUnit=this.unitCfg.nativeUnit;
      this.units=this.unitCfg.units;
      const hasConvertibleUnits =
        this.unitCfg.units.length > 1 ||
        this.unitCfg.units.some((u) => u.factor !== 1 || u.offset !== 0);
      if (hasConvertibleUnits) {
        this._setupDisplayControl();
      }
    }
  }

  /**
   * Angular lifecycle hook invoked just before the component is destroyed to release unit sync subscriptions.
   * @zh Angular 生命周期钩子：组件销毁前释放单位换算同步订阅。
   */
  override ngOnDestroy() {
    this._teardownUnitSync();
    this._unitDestroy$.complete();
    super.ngOnDestroy();
  }

  /**
   * Releases active unit synchronization subscriptions and clears `_displayControl`.
   * @zh 释放当前单位换算同步订阅并重置 `_displayControl`。
   */
  private _teardownUnitSync(): void {
    this._unitDestroy$.next();
    this._displayControl = undefined;
  }

  /**
   * Resolves the currently active unit entry with safe finite non-zero `factor` and finite `offset`.
   * @zh 解析当前生效的单位项，并确保 `factor` 为有限非零数且 `offset` 为有限数。
   * @param unitId - Target unit identifier (`string`) / 目标单位标识（`string`）
   * @returns Safe unit conversion parameters or `null` / 安全的单位换算参数，未命中时返回 `null`
   */
  private _resolveUnit(unitId: string): { id: string; name: string; factor: number; offset: number } | null {
    const unit = this.units.find((u) => u.id == unitId);
    if (!unit) {
      return null;
    }
    const factor = Number.isFinite(unit.factor) && unit.factor !== 0 ? unit.factor : 1;
    const offset = Number.isFinite(unit.offset) ? unit.offset : 0;
    return { ...unit, factor, offset };
  }

  /**
   * Converts a native-unit value to the display value in `currentUnit`.
   * @zh 将原生单位值换算为 `currentUnit` 下的展示值。
   * @param val - Native-unit value (`unknown`) / 原生单位值（`unknown`）
   * @returns Converted display value or `null` / 换算后的展示值或 `null`
   */
  private _toDisplayValue(val: unknown): number | null {
    if (val === '' || val === null || val === undefined) {
      return null;
    }
    const num = typeof val === 'number' ? val : Number(val);
    if (!Number.isFinite(num)) {
      return null;
    }
    const unit = this._resolveUnit(this.currentUnit);
    if (this.currentUnit != this.defaultUnit && unit) {
      const converted = num * unit.factor + unit.offset;
      return Number.isFinite(converted) ? converted : null;
    }
    return num;
  }

  /**
   * Converts a display value in `currentUnit` back to the native-unit value.
   * @zh 将 `currentUnit` 下的展示值反算为原生单位值。
   * @param val - Display-unit value (`unknown`) / 展示单位值（`unknown`）
   * @returns Native-unit value or `null` / 原生单位值或 `null`
   */
  private _toNativeValue(val: unknown): number | null {
    if (val === '' || val === null || val === undefined) {
      return null;
    }
    const num = typeof val === 'number' ? val : Number(val);
    if (!Number.isFinite(num)) {
      return null;
    }
    const unit = this._resolveUnit(this.currentUnit);
    if (this.currentUnit != this.defaultUnit && unit) {
      const nativeVal = (num - unit.offset) / unit.factor;
      return Number.isFinite(nativeVal) ? nativeVal : null;
    }
    return num;
  }

  /**
   * Initializes `_displayControl` and wires bidirectional synchronization with `field.formControl`.
   * @zh 初始化 `_displayControl` 并建立与 `field.formControl` 的双向同步。
   */
  private _setupDisplayControl(): void {
    const modelCtrl = this.field.formControl;
    const initialDisplay = this._toDisplayValue(modelCtrl?.value);
    this.field.inputValue = initialDisplay;
    const displayCtrl = new FormControl<number | string | null>({
      value: initialDisplay,
      disabled: !!modelCtrl?.disabled,
    });
    this._displayControl = displayCtrl;

    displayCtrl.valueChanges.pipe(takeUntil(this._unitDestroy$)).subscribe((displayVal) => {
      if (this._syncing) {
        return;
      }
      this._syncing = true;
      try {
        const isEmpty = displayVal === '' || displayVal === null || displayVal === undefined;
        const nativeVal = isEmpty ? null : this._toNativeValue(displayVal);
        this.field.inputValue = isEmpty ? null : displayVal;
        if (modelCtrl && (isEmpty || nativeVal !== null)) {
          modelCtrl.patchValue(nativeVal);
          if (typeof modelCtrl.markAsDirty === 'function') {
            modelCtrl.markAsDirty();
          }
        }
      } finally {
        this._syncing = false;
      }
    });

    // 用控件级回调而不是 valueChanges / statusChanges：平台大量用 patchValue(v, { emitEvent: false }) 回填，
    // 禁用也有不发事件的，走事件流会漏掉，输入框就停在旧值。
    // Angular 没有公开的反注册方法，靠「是否仍是当前展示控件」判断失效。
    modelCtrl?.registerOnChange((nativeVal: unknown) => {
      if (this._syncing || this._displayControl !== displayCtrl) {
        return;
      }
      const displayVal = this._toDisplayValue(nativeVal);
      this.field.inputValue = displayVal;
      displayCtrl.setValue(displayVal, { emitEvent: false });
    });
    modelCtrl?.registerOnDisabledChange((isDisabled: boolean) => {
      if (this._displayControl === displayCtrl) {
        isDisabled ? displayCtrl.disable({ emitEvent: false }) : displayCtrl.enable({ emitEvent: false });
      }
    });

    if (displayCtrl.events) {
      displayCtrl.events.pipe(takeUntil(this._unitDestroy$)).subscribe((event) => {
        if (event instanceof TouchedChangeEvent && event.touched && modelCtrl) {
          if (!modelCtrl.touched && typeof modelCtrl.markAsTouched === 'function') {
            modelCtrl.markAsTouched();
          }
          this.stateChanges.next();
        }
      });
    }

    if (modelCtrl?.statusChanges) {
      modelCtrl.statusChanges.pipe(takeUntil(this._unitDestroy$)).subscribe(() => {
        this.stateChanges.next();
      });
    }
  }

  /**
   * Propagates input blur to `field.formControl` and notifies `stateChanges` so validation error UI reflects touched state.
   * @zh 将输入框失焦事件同步到 `field.formControl` 并触发 `stateChanges`，确保校验错误状态正确响应 `touched`。
   */
  public onBlur(): void {
    if (this._displayControl && this.field.formControl) {
      if (!this.field.formControl.touched && typeof this.field.formControl.markAsTouched === 'function') {
        this.field.formControl.markAsTouched();
      }
      this.stateChanges.next();
    }
  }

  /**
   * Executes `unitchange` to handle unitchange.
   * @zh 执行 `unitchange`，用于unitchange。
   * @param event - event parameter (`any`) / 事件参数（`any`）
   */
  unitchange(event){
    this.currentUnit=event.value;
    const displayVal = this._toDisplayValue(this.field.formControl?.value);
    this.field.inputValue = displayVal;
    if (this._displayControl) {
      this._syncing = true;
      try {
        this._displayControl.setValue(displayVal, { emitEvent: false });
      } finally {
        this._syncing = false;
      }
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  /**
   * Executes `onChange` to handle on change.
   * @zh 执行 `onChange`，用于当变更。
   * @param e - e parameter (`any`) / e参数（`any`）
   */
  public onChange(e) {
    const rawVal = this._displayControl
      ? this._displayControl.value
      : this.field.formControl?.value;
    const isEmpty = rawVal === '' || rawVal === null || rawVal === undefined;
    if (this._displayControl) {
      this._syncing = true;
      try {
        if (isEmpty) {
          this.field.inputValue = null;
          if (this.field.formControl?.value !== null) {
            this.field.formControl?.patchValue(null);
          }
        } else {
          const nativeVal = this._toNativeValue(rawVal);
          this.field.inputValue = rawVal;
          if (nativeVal !== null && this.field.formControl?.value !== nativeVal) {
            this.field.formControl?.patchValue(nativeVal);
          }
        }
      } finally {
        this._syncing = false;
      }
      return;
    }

    const unit = this._resolveUnit(this.currentUnit);
    if (this.currentUnit != this.defaultUnit && unit) {
      if (!isEmpty) {
        const nativeVal = this._toNativeValue(rawVal);
        if (nativeVal !== null) {
          this.field.formControl.patchValue(nativeVal);
          this.field.inputValue = rawVal;
        }
      } else {
        this.field.formControl.patchValue(null);
        this.field.inputValue = null;
      }
    } else {
      this.field.inputValue = rawVal;
    }
  }
}

/**
 * @fileoverview Module `src/ux/iconpicker/icon-picker.field.ts` providing icon picker field definitions and implementation.
 * @zh 模块文件 `src/ux/iconpicker/icon-picker.field.ts`，提供图标选择器字段相关的定义与实现。
 */


import { DuiStyle } from '@dotos1/dui/base';
import { Directionality } from '@angular/cdk/bidi';
import { coerceBooleanProperty } from '@angular/cdk/coercion';
import { Overlay } from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import { DOCUMENT } from '@angular/common';
import { AfterViewInit, ChangeDetectorRef, Component, ElementRef, Inject, NgZone, OnDestroy, OnInit, Optional, Renderer2, ViewChild,
   ViewContainerRef, ViewEncapsulation, forwardRef, ChangeDetectionStrategy } from '@angular/core';
import { AbstractControl, ControlValueAccessor, FormControl, NG_VALIDATORS, NG_VALUE_ACCESSOR, ValidationErrors, Validator } from '@angular/forms';

import { DialogService} from '@dotos1/dui/common/dialogs';
import { MatInput } from '@angular/material/input';

import { isObject } from 'lodash-es';

import { AbstractTrigger } from '@dotos1/dui/form';
import { TranslateService } from '@dotos1/dui/translator';

import { FontLoaderService } from '@dotos1/dui/common/icon';
import { IconPickerComponent } from './icon-picker.component';

/**
 * Constant/variable `DATEINPUT_CONTROL_VALUE_ACCESSOR` defining dateinput control value accessor in `src/ux/iconpicker`.
 * @zh 常量/变量 `DATEINPUT_CONTROL_VALUE_ACCESSOR`，定义 `src/ux/iconpicker` 中的DATEINPUT表单控件值访问器。
 */
export const DATEINPUT_CONTROL_VALUE_ACCESSOR = {
  provide: NG_VALUE_ACCESSOR,
  useExisting: forwardRef(() => IconPickerField),
  multi: true,
};

/**
 * Constant/variable `DATEFIELD_VALIDATORS` defining datefield validators in `src/ux/iconpicker`.
 * @zh 常量/变量 `DATEFIELD_VALIDATORS`，定义 `src/ux/iconpicker` 中的DATEFIELD校验器列表。
 */
export const DATEFIELD_VALIDATORS = {
  provide: NG_VALIDATORS,
  useExisting: forwardRef(() => IconPickerField),
  multi: true
};

/**
 * Internal FormControl contract exposing Angular's `_unregisterOnChange` hook.
 * @zh 内部表单控件契约，用于安全访问 Angular `FormControl._unregisterOnChange` 解除回调绑定。
 */
interface UnregisterableFormControl extends FormControl {
  _unregisterOnChange?: (fn: (value: unknown) => void) => void;
}

/**
 * Type guard checking whether a FormControl exposes `_unregisterOnChange`.
 * @zh 类型守卫：判断表单控件实例是否提供 `_unregisterOnChange` 方法。
 * @param control - control parameter (`unknown`) / 表单控件参数（`unknown`）
 * @returns Result of type `boolean` / 类型为 `boolean` 的返回值
 */
function hasUnregisterOnChange(control: unknown): control is UnregisterableFormControl {
  return typeof control === 'object' && control !== null && '_unregisterOnChange' in control;
}

/**
 * Angular component `IconPickerField` (selector: 'icon-picker-field') providing icon picker field presentation and interaction in `src/ux/iconpicker`.
 * @zh Angular 组件 `IconPickerField`（selector: 'icon-picker-field'），提供图标选择器字段的视图渲染与交互逻辑（位于 `src/ux/iconpicker`）。
 */
@Component({
  selector: 'icon-picker-field',
  templateUrl: 'icon-picker.field.html',
  styleUrls: ['icon-picker.field.scss'],
  providers: [DATEINPUT_CONTROL_VALUE_ACCESSOR, DATEFIELD_VALIDATORS],
  host: {
    'role': 'icon-picker',
    '[class.icon-picker-field-disabled]': 'disabled',
    '[class.icon-picker-field-opened]': 'opened',
    '[attr.aria-label]': 'label',
    '[attr.aria-required]': 'required?required.toString():false',
    '[attr.aria-disabled]': 'disabled?disabled.toString():false',
    
  },
  encapsulation: ViewEncapsulation.None,
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Default,
})


export class IconPickerField extends AbstractTrigger implements OnInit, AfterViewInit, OnDestroy, ControlValueAccessor, Validator {

  /**
   * Template/content query reference `_mapInput` (`MatInput`) targeting map input.
   * @zh 模板/内容视图查询引用 `_mapInput`（`@ViewChild`），指向映射表输入属性。
   */
  @ViewChild(MatInput) _mapInput: MatInput;
  /**
   * Template/content query reference `input` (`ElementRef<any>`) targeting input.
   * @zh 模板/内容视图查询引用 `input`（`@ViewChild`），指向输入属性。
   */
  @ViewChild('input') input: ElementRef;

  /**
   * Property `mode` (`"auto" | "portrait" | "landscape"`) storing mode (default: `'auto'`).
   * @zh 属性 `mode`（类型：`"auto" | "portrait" | "landscape"`），用于存储或配置模式（默认值：`'auto'`）。
   */
  public mode: 'auto' | 'portrait' | 'landscape' = 'auto';


  /**
   * Property `_onChange` (`(value: any) => void`) storing on change (default: `() => { }`).
   * @zh 属性 `_onChange`（类型：`(value: any) => void`），用于存储或配置当变更（默认值：`() => { }`）。
   */
  _onChange: (value) => void = () => { };

  /**
   * Property `_onTouched` (`() => void`) storing on touched (default: `() => { }`).
   * @zh 属性 `_onTouched`（类型：`() => void`），用于存储或配置当是否已触碰（默认值：`() => { }`）。
   */
  _onTouched = () => { };

  /**
   * Property `_type` (`string`) storing type (default: `'FONT'`).
   * @zh 属性 `_type`（类型：`string`），用于存储或配置类型（默认值：`'FONT'`）。
   */
  _type = 'FONT';
  /**
   * Property `_icon` (`string`) storing icon (default: `''`).
   * @zh 属性 `_icon`（类型：`string`），用于存储或配置图标（默认值：`''`）。
   */
  _icon = '';

  /**
   * Property `label` (`string`) storing label (default: `''`).
   * @zh 属性 `label`（类型：`string`），用于存储或配置标签（默认值：`''`）。
   */
  label = '';

  /**
   * Property `_isDestroyed` (`boolean`) tracking whether this component instance has been destroyed (default: `false`).
   * @zh 属性 `_isDestroyed`（类型：`boolean`），标记当前组件实例是否已销毁（默认值：`false`）。
   */
  private _isDestroyed = false;

  /**
   * Property `_cvaDisabled` (`boolean`) storing disabled state pushed via `ControlValueAccessor.setDisabledState`.
   * @zh 属性 `_cvaDisabled`（类型：`boolean`），存储通过 `ControlValueAccessor.setDisabledState` 传入的禁用状态。
   */
  private _cvaDisabled: boolean | undefined;

  /**
   * Internal fallback FormControl created when the component is bound outside `dui-form`.
   * @zh 脱离 `dui-form` 单独通过 Angular 表单指令绑定时按需创建的内部兜底表单控件。
   */
  private _fallbackFormControl: FormControl<string | null> | undefined;

  /**
   * Property `_formControlUnbind` (`() => void`) releasing the registered `formControl.registerOnChange` listener on destroy.
   * @zh 属性 `_formControlUnbind`（类型：`() => void`），在组件销毁或重新初始化时解绑外部 `formControl.registerOnChange` 回调。
   */
  private _formControlUnbind: (() => void) | undefined;

  /**
   * Gets whether this icon picker is disabled (`disabled: boolean`).
   * @zh 获取当前图标选择器是否禁用（`disabled: boolean`）。
   */
  override get disabled(): boolean {
    return this._cvaDisabled !== undefined ? this._cvaDisabled : super.disabled;
  }

  /**
   * Gets whether error state should be displayed (`showError: boolean`).
   * @zh 获取是否显示表单错误状态（`showError: boolean`），脱离 `dui-form` 独立使用时安全兜底为 `false`。
   */
  override get showError(): boolean {
    if (this.option && typeof this.option.showError === 'function') {
      return this.option.showError(this);
    }
    return false;
  }

  /**
   * Gets the current error state (`errorState: boolean`).
   * @zh 获取当前错误状态（`errorState: boolean`），无 `field.option` 时安全回退为 `false`。
   */
  override get errorState(): boolean {
    const showError = this.showError;
    if (showError !== this._errorState) {
      this._errorState = showError;
      this.stateChanges.next();
    }
    return showError;
  }

  /**
   * Gets the backing FormControl, falling back to an internal instance when bound standalone.
   * @zh 获取当前关联的表单控件，独立绑定表单指令时自动提供内部兜底实例。
   */
  override get formControl(): FormControl<string | null> {
    if (this._field?.formControl) {
      return this._field.formControl;
    }
    if (!this._fallbackFormControl) {
      this._fallbackFormControl = new FormControl<string | null>({
        value: this._icon,
        disabled: !!this._cvaDisabled,
      });
    }
    return this._fallbackFormControl;
  }

  /**
   * Gets the current value (`value: any`).
   * @zh 获取当前值（`value: any`）。
   */
  override get value() { 
    return this._icon; 
  }
  /**
   * Sets the value (`value`).
   * @zh 设置值（`value`）。
   * @param val - New value value (`string`) / 新的值值（`string`）
   */
  override set value(val) {

    if (isObject(val)) {
      this._type = val['type'];
      const valueString: string | null = this.coerceStringProperty(val['value']);
      const allowList: string[] = Array.isArray(this.field?.allow) ? this.field.allow : [];
      if (allowList.indexOf('material') !== -1 && valueString != null && valueString.startsWith('FONT:')) {
        this._icon = valueString.substring(valueString.indexOf(':') + 1, valueString.length);
      } else {
        this._icon = valueString;
      }
      this._selected = this._icon;
      if (this._field) {
        this._field.inputValue = val['text'];
      }
      this.formControl.setValue(this._icon);
      this._onChange(this._icon);
    } else {
      this._icon = this.coerceStringProperty(val);
      this._selected = this._icon;
      if (this._field) {
        this._field.inputValue = this._icon;
      }
      this.formControl.setValue(this._icon);
      this._onChange(this._icon);
    }
  }

  /**
   * Gets the current icon (`icon: any`).
   * @zh 获取当前图标（`icon: any`）。
   */
  get icon() {
    return this._icon;
  }

  /**
   * Gets the current open on focus (`openOnFocus: boolean`).
   * @zh 获取当前打开当聚焦（`openOnFocus: boolean`）。
   */
  get openOnFocus(): boolean { return this._openOnFocus; }
  /**
   * Sets the open on focus (`openOnFocus`).
   * @zh 设置打开当聚焦（`openOnFocus`）。
   * @param value - New open on focus value (`boolean`) / 新的打开当聚焦值（`boolean`）
   */
  set openOnFocus(value: boolean) { this._openOnFocus = coerceBooleanProperty(value); }
  /**
   * Property `_openOnFocus` (`boolean`) storing open on focus.
   * @zh 属性 `_openOnFocus`（类型：`boolean`），用于存储或配置打开当聚焦。
   */
  private _openOnFocus: boolean;

  /**
   * Sets the is open (`isOpen`).
   * @zh 设置是否为打开（`isOpen`）。
   * @param value - New is open value (`boolean`) / 新的是否为打开值（`boolean`）
   */
  override set isOpen(value: boolean) {
    if (value && !this.opened) { this.open(); }
  }

  /**
   * Property `enableKeyEvents` (`boolean`) storing enable key events (default: `true`).
   * @zh 属性 `enableKeyEvents`（类型：`boolean`），用于存储或配置启用键事件集合（默认值：`true`）。
   */
  public override enableKeyEvents = true;

  /**
   * Property `maskRe` (`any`) storing mask re.
   * @zh 属性 `maskRe`（类型：`any`），用于存储或配置遮罩Re。
   */
  protected maskRe;

  /**
   * Property `fontStyle` (`DuiStyle`) storing font style (default: `{}`).
   * @zh 属性 `fontStyle`（类型：`DuiStyle`），用于存储或配置字体样式（默认值：`{}`）。
   */
  public fontStyle: DuiStyle = {};

  /**
   * Creates an instance of `IconPickerField` and initializes its dependencies and internal state.
   * @zh 创建 `IconPickerField` 实例，并初始化其依赖项与内部状态。
   * @param _element - Injected or initial element (`ElementRef<any>`) / 注入或传入的元素（`ElementRef<any>`）
   * @param _dialogService - Injected or initial dialog service (`DialogService`) / 注入或传入的对话框服务（`DialogService`）
   * @param _overlay - Injected or initial overlay (`Overlay`) / 注入或传入的浮层（`Overlay`）
   * @param _ngZone - Injected or initial ng zone (`NgZone`) / 注入或传入的Angular区域(NgZone)（`NgZone`）
   * @param _viewContainerRef - Injected or initial view container ref (`ViewContainerRef`) / 注入或传入的视图容器引用（`ViewContainerRef`）
   * @param translate - Injected or initial translate (`TranslateService`) / 注入或传入的翻译（`TranslateService`）
   * @param fontLoaderService - Injected or initial font loader service (`FontLoaderService`) / 注入或传入的字体加载器服务（`FontLoaderService`）
   * @param _dir - Injected or initial dir (`Directionality`) / 注入或传入的目录（`Directionality`）
   * @param _changeDetectorRef - Injected or initial change detector ref (`ChangeDetectorRef`) / 注入或传入的变更检测器引用（`ChangeDetectorRef`）
   * @param renderer2 - Injected or initial renderer2 (`Renderer2`) / 注入或传入的renderer2（`Renderer2`）
   * @param _document - Injected or initial document (`any`) / 注入或传入的文档对象（`any`）
   */
  constructor(
    public _element: ElementRef,
    protected override _dialogService: DialogService,
    protected override _overlay: Overlay,
    protected override _ngZone: NgZone,
    protected _viewContainerRef: ViewContainerRef,
    protected override translate: TranslateService,
    protected fontLoaderService:FontLoaderService,
    @Optional() protected override _dir: Directionality,
    protected _changeDetectorRef: ChangeDetectorRef,
    public renderer2: Renderer2,
    @Optional() @Inject(DOCUMENT) protected override _document) {
    super(_element, _dialogService, _overlay, _ngZone, translate,  _dir, _document);
  }
  /**
   * Angular lifecycle hook invoked once after component or directive inputs are initialized.
   * @zh Angular 生命周期钩子：在组件或指令的输入属性初始化完成后调用一次。
   */
  override ngOnInit() {
    this.unbindFormControl();
    const externalControl: FormControl | undefined = this._field?.formControl;
    if (externalControl) {
      super.ngOnInit();
      this.field.inputValue = 'menu';
      const onChange = (value: unknown): void => {
        this.syncIconFromValue(value);
      };
      externalControl.registerOnChange(onChange);
      this._formControlUnbind = () => {
        if (hasUnregisterOnChange(externalControl) && typeof externalControl._unregisterOnChange === 'function') {
          externalControl._unregisterOnChange(onChange);
        }
      };
    } else if (this._field) {
      this._field.inputValue = 'menu';
    }
  }

  /**
   * Angular lifecycle hook invoked once after the component's view and child views are initialized.
   * @zh Angular 生命周期钩子：仅在具备有效 `field.option._markForCheck` 时委派父类执行视图后置同步，避免独立表单绑定下 0ms 宏任务抛出空指针异常。
   */
  override ngAfterViewInit(): void {
    if (this._isDestroyed) {
      return;
    }
    const opt: { _markForCheck?: (field: unknown) => void } | undefined = this.option;
    if (this._field && opt && typeof opt._markForCheck === 'function') {
      super.ngAfterViewInit();
    }
  }

  /**
   * Angular lifecycle hook invoked before component destruction to release formControl listener and inherited resources.
   * @zh Angular 生命周期钩子：在组件销毁前解绑外部 `formControl` 回调并释放父类资源。
   */
  override ngOnDestroy(): void {
    this._isDestroyed = true;
    this.unbindFormControl();
    super.ngOnDestroy();
  }

  /**
   * Unregisters the `formControl.registerOnChange` callback bound during `ngOnInit`.
   * @zh 解除 `ngOnInit` 阶段在外部 `formControl` 上注册的变更监听回调。
   */
  private unbindFormControl(): void {
    this._formControlUnbind?.();
    this._formControlUnbind = undefined;
  }

  /**
   * Synchronizes internal `_type`, `_icon`, and `_selected` fields from a model value without re-emitting change events.
   * @zh 从模型值同步内部 `_type`、`_icon` 与 `_selected` 状态，不重复派发变更事件。
   * @param value - value parameter (`unknown`) / 值参数（`unknown`）
   */
  private syncIconFromValue(value: unknown): void {
    const fullIcon = typeof value === 'string' ? value : '';
    let parsedIcon: string | undefined;
    if (fullIcon) {
      if (fullIcon.startsWith('SVG')) {
        const vals = fullIcon.split(':');
        parsedIcon = vals[1];
        this._type = vals[0];
        this._icon = fullIcon;
      } else if (fullIcon.startsWith('FONT')) {
        const vals = fullIcon.split(':');
        this._type = vals[0];
        parsedIcon = vals[1];
        this._icon = parsedIcon;
      } else {
        parsedIcon = fullIcon;
        this._icon = parsedIcon;
      }
    } else {
      this._type = 'UNKNOWN';
      this._icon = parsedIcon;
    }
    this._selected = this._icon;
  }

  /**
   * Writes a new value from Angular Forms (`ControlValueAccessor.writeValue`).
   * @zh 实现 `ControlValueAccessor.writeValue`，接收 Angular 表单写入的外部值。
   * @param value - value parameter (`unknown`) / 值参数（`unknown`）
   */
  writeValue(value: unknown): void {
    this.syncIconFromValue(value);
    if (this._fallbackFormControl) {
      this._fallbackFormControl.setValue(this._icon ?? null, { emitEvent: false });
    }
    this._changeDetectorRef.markForCheck();
  }

  /**
   * Registers the change callback for Angular Forms (`ControlValueAccessor.registerOnChange`).
   * @zh 实现 `ControlValueAccessor.registerOnChange`，注册 Angular 表单值变更回调。
   * @param fn - fn parameter (`(value: unknown) => void`) / 函数参数（`(value: unknown) => void`）
   */
  registerOnChange(fn: (value: unknown) => void): void {
    this._onChange = fn;
  }

  /**
   * Registers the touched callback for Angular Forms (`ControlValueAccessor.registerOnTouched`).
   * @zh 实现 `ControlValueAccessor.registerOnTouched`，注册 Angular 表单失焦触碰回调。
   * @param fn - fn parameter (`() => void`) / 函数参数（`() => void`）
   */
  registerOnTouched(fn: () => void): void {
    this._onTouched = fn;
  }

  /**
   * Updates the disabled state from Angular Forms (`ControlValueAccessor.setDisabledState`).
   * @zh 实现 `ControlValueAccessor.setDisabledState`，响应 Angular 表单禁用状态切换。
   * @param isDisabled - is disabled parameter (`boolean`) / 是否禁用参数（`boolean`）
   */
  setDisabledState(isDisabled: boolean): void {
    this._cvaDisabled = coerceBooleanProperty(isDisabled);
    if (this._fallbackFormControl) {
      if (this._cvaDisabled) {
        this._fallbackFormControl.disable({ emitEvent: false });
      } else {
        this._fallbackFormControl.enable({ emitEvent: false });
      }
    }
    this._changeDetectorRef.markForCheck();
  }

  /**
   * Validates the bound control (`Validator.validate`).
   * @zh 实现 `Validator.validate`，为 Angular 表单校验器注册提供合法契约实现。
   * @param _control - Bound form control instance / 绑定的表单控件实例
   * @returns Result of type `ValidationErrors` / 类型为 `ValidationErrors` 的返回值
   */
  validate(_control: AbstractControl<unknown, unknown>): ValidationErrors | null {
    return null;
  }
  /**
   * Executes `isColor` to handle is color.
   * @zh 执行 `isColor`，用于是否为颜色。
   * @param value - value parameter (`any`) / 值参数（`any`）
   */
  isColor(value){
    if(value&&value.indexOf("#")!==-1){
      return true;
    }else{
      return false;
    }
  }

  /**
   * Executes `isPattern` to handle is pattern.
   * @zh 执行 `isPattern`，用于是否为模式/图案。
   * @param value - value parameter (`any`) / 值参数（`any`）
   */
  isPattern(value){
    if(value&&value.indexOf("/api/")!==-1){
      return true;
    }else{
      return false;
    }
  }
  /**
   * Executes `coerceStringProperty` to handle coerce string property.
   * @zh 执行 `coerceStringProperty`，用于强制转换字符串属性。
   * @param value - value parameter (`any`) / 值参数（`any`）
   * @returns Result of type `string` / 类型为 `string` 的返回值
   */
  private coerceStringProperty(value): string {
    const d: string = value ? value + '' : null;
    return d;
  }

  /**
   * Executes `_selectAndClose` to handle select and close.
   * @zh 执行 `_selectAndClose`，用于下拉选择And关闭。
   * @param val - val parameter (`any`) / 值参数（`any`）
   */
  override _selectAndClose(val): void {
    const prev: string | null = this.formControl.value ?? null;
    // 存库格式必须保持带前缀的完整串（FONT:home / SVG:name:url），所以按字符串赋值，不走对象分支（那里会去掉 FONT:）
    const picked: { value?: string; type?: string } = isObject(val) ? val : { value: val };
    this.value = picked.value;
    if (picked.type) {
      this._type = picked.type;
    }
    this._onTouched();
    if ((this.formControl.value ?? null) !== prev) {
      this._emitChangeEvent();
    }
    this._mapInput?.focus();
    this._mapInput?.ngDoCheck();
    this.close();
  }

  /**
   * Executes `clear` to handle clear.
   * @zh 执行 `clear`，用于清空。
   */
  clear(): void {
    if (!this.formControl.value && !this._icon) {
      return;
    }
    this.value = undefined;
    if (this._field) {
      this._field.inputValue = undefined;
    }
    this._onTouched();
    this._emitChangeEvent();
  }

  /**
   * Executes `open` to handle open.
   * @zh 执行 `open`，用于打开。
   */
  override open(): void {
    super.beforeOpen();
    if (!this._portal) {
      this._portal = new ComponentPortal(IconPickerComponent, this._viewContainerRef);
    }
    super.postOpen({
      allow: this.field.allow == undefined ? false : this.field.allow,
      iconpath:this.field.iconpath== undefined?'':this.field.iconpath,
      fontpath:this.field.fontpath== undefined?'':this.field.fontpath,
      custompath: this.field.custompath== undefined?'':this.field.custompath,
    });
  }
}

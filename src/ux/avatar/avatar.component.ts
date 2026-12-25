/**
 * @fileoverview Module `src/ux/avatar/avatar.component.ts` providing avatar component definitions and implementation.
 * @zh 模块文件 `src/ux/avatar/avatar.component.ts`，提供头像组件相关的定义与实现。
 */

import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnChanges,
  SimpleChanges,
  OnDestroy,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  ViewChild,
  ElementRef,
  Optional
} from '@angular/core';
import { Avatar } from './avatar';
import { AvatarService } from './avatar.service';
import { IAVatar } from './avatar.interface';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';

/**
 * Type alias `Style` representing style (`Partial<CSSStyleDeclaration>`).
 * @zh 类型别名 `Style`，表示样式（`Partial<CSSStyleDeclaration>`）。
 */
type Style = Partial<CSSStyleDeclaration>;

/**
 * Angular component `AvatarComponent` (selector: 'dui-avatar') providing avatar component presentation and interaction in `src/ux/avatar`.
 * @zh Angular 组件 `AvatarComponent`（selector: 'dui-avatar'），提供头像组件的视图渲染与交互逻辑（位于 `src/ux/avatar`）。
 */
@Component({
  selector: 'dui-avatar',

  templateUrl: './avatar.component.html',
  changeDetection:ChangeDetectionStrategy.Default,
  standalone: false,
  
})
export class AvatarComponent implements OnChanges, OnDestroy {

  /**
   * Template/content query reference `imgElement` (`ElementRef<any>`) targeting img element.
   * @zh 模板/内容视图查询引用 `imgElement`（`@ViewChild`），指向图片元素。
   */
  @ViewChild('imageAvatar',{static:false}) imgElement: ElementRef;

  /**
   * Input property `round` (`boolean`) configuring round (default: `true`).
   * @zh 输入属性 `round`（类型：`boolean`），用于配置四舍五入（默认值：`true`）。
   */
  @Input()
  public round = true;
  /**
   * Input property `size` (`string | number`) configuring size (default: `50`).
   * @zh 输入属性 `size`（类型：`string | number`），用于配置尺寸（默认值：`50`）。
   */
  @Input()
  public size: string | number = 50;
  /**
   * Input property `textSizeRatio` (`number`) configuring text size ratio (default: `3`).
   * @zh 输入属性 `textSizeRatio`（类型：`number`），用于配置文本尺寸比例（默认值：`3`）。
   */
  @Input()
  public textSizeRatio = 3;
  /**
   * Input property `bgColor` (`string`) configuring bg color.
   * @zh 输入属性 `bgColor`（类型：`string`），用于配置背景颜色。
   */
  @Input()
  public bgColor: string | undefined;
  /**
   * Input property `fgColor` (`string`) configuring fg color (default: `'#FFF'`).
   * @zh 输入属性 `fgColor`（类型：`string`），用于配置前景颜色（默认值：`'#FFF'`）。
   */
  @Input()
  public fgColor = '#FFF';
  /**
   * Input property `borderColor` (`string`) configuring border color.
   * @zh 输入属性 `borderColor`（类型：`string`），用于配置边框颜色。
   */
  @Input()
  public borderColor: string | undefined;
  /**
   * Input property `style` (`Partial<CSSStyleDeclaration>`) configuring style (default: `{}`).
   * @zh 输入属性 `style`（类型：`Partial<CSSStyleDeclaration>`），用于配置样式（默认值：`{}`）。
   */
  @Input()
  public style: Style = {};
  /**
   * Input property `cornerRadius` (`string | number`) configuring corner radius (default: `0`).
   * @zh 输入属性 `cornerRadius`（类型：`string | number`），用于配置corner半径（默认值：`0`）。
   */
  @Input()
  public cornerRadius: string | number = 0;

  /**
   * Input setter `value` updating value.
   * @zh 输入属性 `value` 的设置器，用于更新值。
   * @param v - New value value (`IAVatar`) / 新的值值（`IAVatar`）
   */
  @Input()
  public set value(v) {
    this._imageLoadFailed = false;
    this._hasActiveImage = false;
    if (v) {
      const resolvedSrc: string | SafeUrl | undefined = v.avatar || v.src;
      this._value = new Avatar(v.id, v.name, resolvedSrc);
    } else {
      this._value = null;
      this.avatarSrc = null;
      this.avatarText = null;
      this.isImageAvatar = false;
    }
  }

  /**
   * Gets the current value (`value: any`).
   * @zh 获取当前值（`value: any`）。
   */
  public get value() {
    return this._value;
  }

  /**
   * Property `_value` (`IAVatar`) storing value.
   * @zh 属性 `_value`（类型：`IAVatar`），用于存储或配置值。
   */
  private _value: IAVatar;

  /**
   * Property `_imageLoadFailed` (`boolean`) storing whether the current image failed to load (default: `false`).
   * @zh 属性 `_imageLoadFailed`（类型：`boolean`），标记当前头像图片是否加载失败（默认值：`false`）。
   */
  private _imageLoadFailed: boolean = false;

  /**
   * Property `_hasActiveImage` (`boolean`) storing whether an image attempt is currently active (default: `false`).
   * @zh 属性 `_hasActiveImage`（类型：`boolean`），标记当前是否已进入图片头像渲染尝试（默认值：`false`）。
   */
  private _hasActiveImage: boolean = false;

  /**
   * Input property `initialsSize` (`string | number`) configuring initials size (default: `0`).
   * @zh 输入属性 `initialsSize`（类型：`string | number`），用于配置初始尺寸（默认值：`0`）。
   */
  @Input()
  public initialsSize: string | number = 0;

  /**
   * Output event emitter `clickOnAvatar` (`EventEmitter<IAVatar>`) firing when click on avatar occurs.
   * @zh 输出事件 `clickOnAvatar`（类型：`EventEmitter<IAVatar>`），当触发点击当头像时向外发出事件。
   */
  @Output()
  public clickOnAvatar: EventEmitter<IAVatar> = new EventEmitter<IAVatar>();

  /**
   * Property `isAlive` (`boolean`) storing is alive (default: `true`).
   * @zh 属性 `isAlive`（类型：`boolean`），用于存储或配置是否为Alive（默认值：`true`）。
   */
  public isAlive = true;
  /**
   * Property `avatarSrc` (`string | SafeUrl`) storing avatar src (default: `null`).
   * @zh 属性 `avatarSrc`（类型：`string | SafeUrl`），用于存储或配置头像源路径（默认值：`null`）。
   */
  public avatarSrc: string | SafeUrl = null;
  /**
   * Property `avatarText` (`string`) storing avatar text (default: `null`).
   * @zh 属性 `avatarText`（类型：`string`），用于存储或配置头像文本（默认值：`null`）。
   */
  public avatarText: string | null = null;
  /**
   * Property `avatarStyle` (`Partial<CSSStyleDeclaration>`) storing avatar style (default: `{}`).
   * @zh 属性 `avatarStyle`（类型：`Partial<CSSStyleDeclaration>`），用于存储或配置头像样式（默认值：`{}`）。
   */
  public avatarStyle: Style = {};
  /**
   * Property `hostStyle` (`Partial<CSSStyleDeclaration>`) storing host style (default: `{}`).
   * @zh 属性 `hostStyle`（类型：`Partial<CSSStyleDeclaration>`），用于存储或配置宿主样式（默认值：`{}`）。
   */
  public hostStyle: Style = {};
  /**
   * Property `isImageAvatar` (`boolean`) storing is image avatar (default: `false`).
   * @zh 属性 `isImageAvatar`（类型：`boolean`），用于存储或配置是否为图像头像（默认值：`false`）。
   */
  public isImageAvatar=false;

  /**
   * Creates an instance of `AvatarComponent` and initializes its dependencies and internal state.
   * @zh 创建 `AvatarComponent` 实例，并初始化其依赖项与内部状态。
   * @param changeDetectionRef - Injected or initial change detection ref (`ChangeDetectorRef`) / 注入或传入的变更变更检测引用（`ChangeDetectorRef`）
   * @param avatarService - Injected or initial avatar service (`AvatarService`) / 注入或传入的头像服务（`AvatarService`）
   * @param sanitizer - Injected or initial sanitizer (`DomSanitizer`) / 注入或传入的安全清理器（`DomSanitizer`）
   */
  constructor(
    protected changeDetectionRef: ChangeDetectorRef,
    private avatarService: AvatarService,
    @Optional() private sanitizer?: DomSanitizer
  ) {}

  /**
   * Executes `onAvatarClicked` to handle on avatar clicked.
   * @zh 执行 `onAvatarClicked`，用于当头像点击。
   */
  public onAvatarClicked(): void {
    this.clickOnAvatar.emit(this.value);
  }

  /**
   * Angular lifecycle hook invoked when data-bound input properties change.
   * @zh Angular 生命周期钩子：当数据绑定的输入属性发生变更时调用。
   * @param changes - changes parameter (`{ [propName: string]: SimpleChange<any>; }`) / 变更集合参数（`{ [propName: string]: SimpleChange<any>; }`）
   */
  public ngOnChanges(changes: SimpleChanges): void {
    if (changes['value']) {
      this._imageLoadFailed = false;
      this._hasActiveImage = false;
      this.fetchAvatarSource();
      this.initializeAvatar();
    }
  }

  /**
   * Executes `fetchAvatarSource` to handle fetch avatar source.
   * @zh 执行 `fetchAvatarSource`，用于获取头像源。
   */
  public fetchAvatarSource(): void {
    if (!this.value) {
      this.avatarSrc = null;
      this.avatarText = null;
      this.isImageAvatar = false;
      this._hasActiveImage = false;
      return;
    }
    if (this._hasActiveImage) {
      this._imageLoadFailed = true;
      this.fallbackToTextAvatar(this.value);
      return;
    }
    if (
      this._imageLoadFailed ||
      this.avatarService.isTextAvatar(this.value) ||
      !this.hasNonEmptySrc(this.value.src)
    ) {
      this.fallbackToTextAvatar(this.value);
      return;
    }
    this.buildImageAvatar(this.value);
  }

  /**
   * Angular lifecycle hook invoked just before the component, directive, or service is destroyed to release subscriptions and resources.
   * @zh Angular 生命周期钩子：在组件、指令或服务销毁前调用，用于释放订阅与清理资源。
   */
  public ngOnDestroy(): void {
    this.isAlive = false;
  }

  /**
   * Executes `initializeAvatar` to handle initialize avatar.
   * @zh 执行 `initializeAvatar`，用于初始化头像。
   */
  private initializeAvatar(): void {
    this.hostStyle = {
      width: this.size + 'px',
      height: this.size + 'px'
    };
  }

  /**
   * Executes `buildTextAvatar` to handle build text avatar.
   * @zh 执行 `buildTextAvatar`，用于构建文本头像。
   * @param avatarSource - avatar source parameter (`IAVatar`) / 头像源参数（`IAVatar`）
   */
  private buildTextAvatar(avatarSource: IAVatar): void {
    this.avatarText = avatarSource.getAvatar(+this.initialsSize);
    this.avatarStyle = this.getInitialsStyle(avatarSource.name);
  }

  /**
   * Executes `fallbackToTextAvatar` to switch to text avatar state without retrying failed images.
   * @zh 执行 `fallbackToTextAvatar`，用于回退至文本首字母头像并清空图片状态。
   * @param avatarSource - avatar source parameter (`IAVatar`) / 头像源参数（`IAVatar`）
   */
  private fallbackToTextAvatar(avatarSource: IAVatar): void {
    this.isImageAvatar = false;
    this.avatarSrc = null;
    this._hasActiveImage = false;
    this.buildTextAvatar(avatarSource);
  }

  /**
   * Executes `hasNonEmptySrc` to check whether an avatar source has a non-empty URL.
   * @zh 执行 `hasNonEmptySrc`，用于检查头像源地址是否非空。
   * @param src - src parameter (`string | SafeUrl`) / 源路径参数（`string | SafeUrl`）
   * @returns Result of type `boolean` / 类型为 `boolean` 的返回值
   */
  private hasNonEmptySrc(src: string | SafeUrl | undefined): boolean {
    if (!src) {
      return false;
    }
    if (typeof src === 'string') {
      return src.trim().length > 0;
    }
    return true;
  }

  /**
   * Executes `isValidImageDataUrl` to validate a base64 image data URL before binding.
   * @zh 执行 `isValidImageDataUrl`，用于校验 base64 图片数据地址是否合法。
   * @param rawUrl - raw url parameter (`string`) / 原始链接参数（`string`）
   * @returns Result of type `boolean` / 类型为 `boolean` 的返回值
   */
  private isValidImageDataUrl(rawUrl: string): boolean {
    const commaIdx: number = rawUrl.indexOf(',');
    if (commaIdx <= 0) {
      return false;
    }
    const header: string = rawUrl.slice(0, commaIdx).trim();
    // 不限定 MIME：IM vCard 常见类型缺失或写错，浏览器在 <img> 里按内容识别，照样能显示
    if (!/^data:[^,]*;base64$/i.test(header)) {
      return false;
    }
    const base64: string = rawUrl.slice(commaIdx + 1).replace(/\s+/g, '');
    if (base64.length === 0) {
      return false;
    }
    const base64regex: RegExp = /^([0-9a-zA-Z+/]{4})*(([0-9a-zA-Z+/]{2}==)|([0-9a-zA-Z+/]{3}=))?$/;
    return base64regex.test(base64);
  }

  /**
   * Executes `buildImageAvatar` to handle build image avatar.
   * @zh 执行 `buildImageAvatar`，用于构建图像头像。
   * @param avatarSource - avatar source parameter (`IAVatar`) / 头像源参数（`IAVatar`）
   */
  private buildImageAvatar(avatarSource: IAVatar): void {
    this.avatarStyle = this.getImageStyle();

    if (typeof avatarSource.src === 'string') {
      const rawSrc: string = avatarSource.src.trim();
      if (rawSrc.toLowerCase().startsWith('data:')) {
        if (!this.isValidImageDataUrl(rawSrc)) {
          this._imageLoadFailed = true;
          this.fallbackToTextAvatar(avatarSource);
          return;
        }
        this.avatarSrc = this.sanitizer ? this.sanitizer.bypassSecurityTrustUrl(rawSrc) : rawSrc;
      } else {
        this.avatarSrc = rawSrc;
      }
    } else {
      this.avatarSrc = avatarSource.src;
    }
    this.isImageAvatar = true;
    this._hasActiveImage = true;
  }

  /**
   * Executes `getInitialsStyle` to handle get initials style.
   * @zh 执行 `getInitialsStyle`，用于获取初始样式。
   * @param avatarValue - avatar value parameter (`string`) / 头像值参数（`string`）
   * @returns Result of type `Partial<CSSStyleDeclaration>` / 类型为 `Partial<CSSStyleDeclaration>` 的返回值
   */
  private getInitialsStyle(avatarValue: string): Style {
    return {
      maxWidth: '100%',
      borderRadius: this.round ? '50%' : this.cornerRadius + 'px',
      border: this.borderColor ? '1px solid ' + this.borderColor : '',
      width: this.size + 'px',
      height: this.size + 'px',
      textAlign: 'center',
      textTransform: 'uppercase',
      color: this.fgColor,
      backgroundColor: this.bgColor
        ? this.bgColor
        : this.avatarService.getRandomColor(avatarValue),
      font:
        Math.floor(+this.size / this.textSizeRatio) +
        'px Helvetica, Arial, sans-serif',
      lineHeight: this.size + 'px',
      ...this.style
    };
  }

  /**
   * Executes `getImageStyle` to handle get image style.
   * @zh 执行 `getImageStyle`，用于获取图像样式。
   * @returns Result of type `Partial<CSSStyleDeclaration>` / 类型为 `Partial<CSSStyleDeclaration>` 的返回值
   */
  private getImageStyle(): Style {
    return {
      maxWidth: '100%',
      borderRadius: this.round ? '50%' : this.cornerRadius + 'px',
      border: this.borderColor ? '1px solid ' + this.borderColor : '',
      width: this.size + 'px',
      height: this.size + 'px',
      ...this.style,
    };
  }
}

/**
 * @fileoverview Module `src/common/carousel/carousel-slide/carousel-slide.component.ts` providing carousel slide component definitions and implementation.
 * @zh 模块文件 `src/common/carousel/carousel-slide/carousel-slide.component.ts`，提供carouselslide组件相关的定义与实现。
 */

import { ListKeyManagerOption } from '@angular/cdk/a11y';
import {
  Component,
  Input,
  OnInit,
  TemplateRef,
  ViewChild, ChangeDetectionStrategy
} from '@angular/core';
import { DomSanitizer, SafeStyle } from '@angular/platform-browser';
import { MatCarouselSlide } from './carousel-slide';

/**
 * Control character pattern rejected in CSS image URLs.
 * @zh 禁止出现在 CSS 图片 URL 中的控制字符正则。
 */
const CONTROL_CHAR_RE = /[\u0000-\u001f\u007f]/;

/**
 * Scheme prefix pattern used to detect explicit URL protocols.
 * @zh 用于检测显式 URL 协议前缀的正则。
 */
const URL_SCHEME_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

/**
 * Validates that a slide image URL uses http(s): or a restricted relative path and formats it as a CSS `url(...)` value.
 * @zh 校验幻灯片图片 URL 仅使用 http(s): 或受限相对路径，并对特殊字符进行 CSS 字符串转义后拼装为 `url(...)`。
 * @param raw - raw parameter (`unknown`) / 原始图片地址参数（`unknown`）
 * @returns Result of type `string` / 类型为 `string` 的返回值
 */
function buildSafeSlideImageUrl(raw: unknown): string {
  if (typeof raw !== 'string') {
    return '';
  }
  const trimmed = raw.trim();
  if (!trimmed || CONTROL_CHAR_RE.test(trimmed)) {
    return '';
  }

  let allowed = false;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      allowed = parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      allowed = false;
    }
  } else if (
    !trimmed.startsWith('//')
    && !trimmed.startsWith('/\\')
    && !trimmed.startsWith('\\')
    && !URL_SCHEME_RE.test(trimmed)
    && !/^[^/?#]*:/.test(trimmed)
  ) {
    allowed = true;
  }

  if (!allowed) {
    return '';
  }

  const escaped = trimmed
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/'/g, "\\'");
  return `url("${escaped}")`;
}

/**
 * A single slide projected into {@link MatCarouselComponent}.
 * @zh 投影进 {@link MatCarouselComponent} 的单张幻灯片。
 */
@Component({
  selector: 'mat-carousel-slide',
  templateUrl: './carousel-slide.component.html',
  styleUrls: ['./carousel-slide.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Default
})
export class MatCarouselSlideComponent
  implements ListKeyManagerOption, MatCarouselSlide, OnInit {
  /**
   * Property `_image` (`SafeStyle`) storing sanitized background-image CSS value (default: `''`).
   * @zh 属性 `_image`（类型：`SafeStyle`），用于存储净化转义后的背景图片样式值（默认值：`''`）。
   */
  private _image: SafeStyle = '';

  /**
   * Gets the sanitized CSS `background-image` value for this slide.
   * @zh 获取当前幻灯片经校验与转义后的背景图片样式值。
   */
  public get image(): SafeStyle {
    return this._image;
  }

  /**
   * Sets the slide background image URL after protocol validation and CSS string escaping.
   * @zh 设置幻灯片背景图片 URL，并在赋值时执行协议校验与 CSS 字符串转义。
   */
  @Input()
  public set image(value: SafeStyle) {
    this._image = buildSafeSlideImageUrl(value);
  }
  /**
   * Input property `overlayColor` (`string`) configuring overlay color (default: `'#00000040'`).
   * @zh 悬浮遮罩的颜色。
   * @zh 悬浮遮罩的颜色。
   */
  @Input() public overlayColor = '#00000040';
  /**
   * Input property `hideOverlay` (`boolean`) configuring hide overlay (default: `false`).
   * @zh 隐藏悬浮遮罩。
   * @zh 隐藏悬浮遮罩。
   */
  @Input() public hideOverlay = false;
  /**
   * Input property `disabled` (`boolean`) configuring disabled (default: `false`).
   * @zh 禁用该幻灯片（跳过键盘导航）。
   * @zh 禁用该幻灯片（跳过键盘导航）。
   */
  @Input() public disabled = false;

  /**
   * Template/content query reference `templateRef` (`TemplateRef<unknown>`) targeting template ref.
   * @zh 该幻灯片投影内容的模板引用。
   * @zh 该幻灯片投影内容的模板引用。
   */
  @ViewChild(TemplateRef) public templateRef: TemplateRef<unknown>;
    
  /**
   * Creates an instance of `MatCarouselSlideComponent` and initializes its dependencies and internal state.
   * @zh 创建 `MatCarouselSlideComponent` 实例，并初始化其依赖项与内部状态。
   * @param sanitizer - Injected or initial sanitizer (`DomSanitizer`) / 注入或传入的安全清理器（`DomSanitizer`）
   */
  constructor(public sanitizer: DomSanitizer) {
  }

  /**
   * Angular lifecycle hook invoked once after component or directive inputs are initialized.
   * @zh Angular 生命周期钩子：在组件或指令的输入属性初始化完成后调用一次。
   */
  public ngOnInit(): void {
    // 图像 URL 校验与转义已在 image setter 中实时完成，此处保留生命周期钩子以兼容既有契约。
  }
}

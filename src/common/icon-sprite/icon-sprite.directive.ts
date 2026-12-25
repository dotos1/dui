/**
 * @fileoverview Module `src/common/icon-sprite/icon-sprite.directive.ts` providing icon sprite directive definitions and implementation.
 * @zh 模块文件 `src/common/icon-sprite/icon-sprite.directive.ts`，提供图标sprite指令相关的定义与实现。
 */

import { Directive, ElementRef, Renderer2, Input, OnInit } from '@angular/core';


/**
 * Strict XML/HTML attribute name pattern without namespace colons, whitespace, or special characters.
 * @zh 严格合法的属性名格式正则（不允许命名空间冒号、空白与特殊字符）。
 */
const VALID_ATTR_NAME_RE = /^[a-zA-Z][a-zA-Z0-9_-]*$/;

/**
 * Safe ARIA/data attribute prefix pattern.
 * @zh 安全的 ARIA 与自定义 data 属性前缀正则。
 */
const SAFE_PREFIXED_ATTR_RE = /^(?:aria|data)-[a-z0-9_-]+$/;

/**
 * Whitelist of safe SVG presentation, layout, and accessibility attribute names (lowercased).
 * @zh 安全的 SVG 展示、布局与无障碍属性名白名单（小写）。
 */
const SAFE_SVG_ATTRIBUTES = new Set<string>([
  'id', 'class', 'role', 'title', 'tabindex', 'focusable', 'lang', 'dir', 'part', 'slot',
  'width', 'height', 'x', 'y', 'viewbox', 'preserveaspectratio', 'version',
  'fill', 'fill-opacity', 'fill-rule',
  'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit',
  'stroke-dasharray', 'stroke-dashoffset', 'stroke-opacity',
  'opacity', 'color', 'visibility', 'display', 'overflow', 'pointer-events', 'cursor', 'transform',
  'vector-effect', 'shape-rendering', 'image-rendering', 'text-rendering', 'color-rendering',
  'color-interpolation', 'color-interpolation-filters', 'paint-order',
  'alignment-baseline', 'baseline-shift', 'dominant-baseline', 'direction',
  'letter-spacing', 'word-spacing', 'font-family', 'font-size', 'font-style', 'font-weight',
  'text-anchor', 'text-decoration', 'stop-color', 'stop-opacity',
  'flood-color', 'flood-opacity', 'lighting-color',
]);

/**
 * Checks whether an attribute name is safe to apply on an SVG host element via Renderer2.
 * @zh 校验属性名是否允许安全设置到宿主 SVG 元素上（拒绝事件处理器、链接、样式及非白名单属性）。
 * @param name - name parameter (`unknown`) / 属性名参数（`unknown`）
 * @returns Result of type `boolean` / 类型为 `boolean` 的返回值
 */
function isSafeSvgAttributeName(name: unknown): name is string {
  if (typeof name !== 'string' || !VALID_ATTR_NAME_RE.test(name)) {
    return false;
  }
  const lower = name.toLowerCase();
  if (lower.startsWith('on') || lower === 'style' || lower === 'href' || lower === 'src' || lower === 'srcdoc') {
    return false;
  }
  return SAFE_SVG_ATTRIBUTES.has(lower) || SAFE_PREFIXED_ATTR_RE.test(lower);
}

/**
 * Sets one or more arbitrary attributes on the host SVG element, given as
 * `[name, value]` tuple(s) via `attribute`.
 * @zh 通过 `attribute` 输入的 `[名称, 值]` 元组，为宿主 SVG 元素设置一个或多个安全的展示/无障碍属性。
 */
@Directive({
  selector: '[svgIconSpriteAttr]',
  standalone: false
})
export class IconSpriteDirective implements OnInit {

  /**
   * One `[name, value]` attribute tuple, or an array of them, to set on the host SVG element.
   * @zh 一个 `[名称, 值]` 属性元组，或元组数组，用于设置到宿主 SVG 元素上。
   */
  @Input() attribute: [string, string] | Array<[string, string]>;

  /**
   * Creates an instance of `IconSpriteDirective` and initializes its dependencies and internal state.
   * @zh 创建 `IconSpriteDirective` 实例，并初始化其依赖项与内部状态。
   * @param renderer - Injected or initial renderer (`Renderer2`) / 注入或传入的渲染器（`Renderer2`）
   * @param el - Injected or initial el (`ElementRef<any>`) / 注入或传入的DOM元素（`ElementRef<any>`）
   */
  constructor(
    public renderer: Renderer2,
    public el: ElementRef
  ) {}

  /**
   * Angular lifecycle hook invoked once after component or directive inputs are initialized.
   * @zh Angular 生命周期钩子：在组件或指令的输入属性初始化完成后调用一次。
   */
  ngOnInit(): void {
    if (!Array.isArray(this.attribute) || this.attribute.length === 0) {
      return;
    }

    if (this.attribute.some((item: unknown) => Array.isArray(item))) {
      const attributeArr = this.attribute as Array<[string, string]>;

      attributeArr.forEach((obj: [string, string]) => {
        this.applySafeAttribute(obj);
      });
    } else {
      const attribute = this.attribute as [string, string];

      this.applySafeAttribute(attribute);
    }
  }

  /**
   * Validates and applies a single `[name, value]` attribute tuple to the host element.
   * @zh 校验单个 `[名称, 值]` 属性元组并仅在属性名安全时应用到宿主元素。
   * @param entry - entry parameter (`readonly string[]`) / 属性元组参数（`readonly string[]`）
   */
  private applySafeAttribute(entry: ReadonlyArray<string> | null | undefined): void {
    if (!Array.isArray(entry) || entry.length === 0) {
      return;
    }
    const attrName: unknown = entry[0];
    if (!isSafeSvgAttributeName(attrName)) {
      return;
    }
    const rawValue: unknown = entry[1];
    const attrValue = rawValue != null ? String(rawValue) : '';
    this.renderer.setAttribute(this.el.nativeElement, attrName, attrValue);
  }
}

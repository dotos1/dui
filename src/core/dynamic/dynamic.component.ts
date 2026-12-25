/**
 * @fileoverview Module `src/core/dynamic/dynamic.component.ts` providing dynamic component definitions and implementation.
 * @zh 模块文件 `src/core/dynamic/dynamic.component.ts`，提供动态组件相关的定义与实现。
 */

import {
  AsyncPipe,
  CurrencyPipe,
  DatePipe,
  DecimalPipe,
  JsonPipe,
  KeyValuePipe,
  LowerCasePipe,
  NgClass,
  NgFor,
  NgIf,
  NgStyle,
  NgSwitch,
  NgSwitchCase,
  NgSwitchDefault,
  NgTemplateOutlet,
  PercentPipe,
  SlicePipe,
  TitleCasePipe,
  UpperCasePipe,
} from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ComponentRef,
  inject,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Optional,
  SimpleChanges,
  Type,
  ViewContainerRef,
  ViewEncapsulation,
  ɵcompileComponent,
} from '@angular/core';
import { isScriptUrl } from '../../base/sanitize-dom';
import { SafeurlPipe } from './safeurl.pipe';

/**
 * Constant `DYNAMIC_COMMON_IMPORTS` (`readonly Type<unknown>[]`) listing standalone Angular common directives and pipes preserved under `ngJitMode=false` production builds.
 * @zh 常量 `DYNAMIC_COMMON_IMPORTS`（类型：`readonly Type<unknown>[]`），提供在 `ngJitMode=false` 生产构建下元数据依然完整的 `@angular/common` 独立指令与管道列表。
 */
const DYNAMIC_COMMON_IMPORTS: ReadonlyArray<Type<unknown>> = [
  NgIf,
  NgFor,
  NgSwitch,
  NgSwitchCase,
  NgSwitchDefault,
  NgClass,
  NgStyle,
  NgTemplateOutlet,
  AsyncPipe,
  JsonPipe,
  DatePipe,
  DecimalPipe,
  PercentPipe,
  CurrencyPipe,
  SlicePipe,
  UpperCasePipe,
  LowerCasePipe,
  TitleCasePipe,
  KeyValuePipe,
];

/**
 * Angular component `DynamicComponent` (selector: 'dui-dynamic') providing dynamic component presentation and interaction in `src/core/dynamic`.
 * @zh Angular 组件 `DynamicComponent`（selector: 'dui-dynamic'），提供动态组件的视图渲染与交互逻辑（位于 `src/core/dynamic`）。
 */
@Component({
  selector: 'dui-dynamic',
  templateUrl: './dynamic.component.html',
  encapsulation: ViewEncapsulation.None,
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Default,
})
export class DynamicComponent implements OnInit, OnChanges, OnDestroy {
  /**
   * Input property `tmpl` (`string`) configuring tmpl.
   * @zh 输入属性 `tmpl`（类型：`string`），用于配置模板字符串。
   */
  @Input()
  tmpl: string = '';

  /**
   * Input property `data` (`any`) configuring data.
   * @zh 输入属性 `data`（类型：`any`），用于配置数据。
   */
  @Input()
  data;

  /**
   * Input property `extraImports` (`readonly Type<unknown>[]`) configuring extra imports (default: `[]`).
   * @zh 输入属性 `extraImports`（类型：`readonly Type<unknown>[]`），用于配置动态模板额外导入的独立组件、指令、管道或模块列表（默认值：`[]`）。
   */
  @Input()
  extraImports: ReadonlyArray<Type<unknown>> = [];

  /**
   * Property `template` (`string`) storing template.
   * @zh 属性 `template`（类型：`string`），用于存储或配置已清洗的模板字符串。
   */
  template: string = '';

  /**
   * Property `viewRef` (`ViewContainerRef`) storing view ref (default: `inject(ViewContainerRef)`).
   * @zh 属性 `viewRef`（类型：`ViewContainerRef`），用于存储或配置视图引用（默认值：`inject(ViewContainerRef)`）。
   */
  viewRef: ViewContainerRef = inject(ViewContainerRef);

  /**
   * Property `componentRef` (`ComponentRef<{ data: unknown; }>`) storing component ref.
   * @zh 属性 `componentRef`（类型：`ComponentRef<{ data: unknown; }>`），用于存储或配置动态组件实例引用。
   */
  private componentRef?: ComponentRef<{ data: unknown }>;

  /**
   * Property `initialized` (`boolean`) storing initialized state (default: `false`).
   * @zh 属性 `initialized`（类型：`boolean`），用于存储或配置组件是否已完成首次初始化（默认值：`false`）。
   */
  private initialized: boolean = false;

  /**
   * Creates an instance of `DynamicComponent` and initializes its dependencies and internal state.
   * @zh 创建 `DynamicComponent` 实例，并初始化其依赖项与内部状态。
   * @param safeUrl - Injected or initial safe url (`SafeurlPipe`) / 注入或传入的安全链接地址（`SafeurlPipe`）
   * @param detectChange - Injected or initial detect change (`ChangeDetectorRef`) / 注入或传入的检测变更（`ChangeDetectorRef`）
   */
  constructor(
    @Optional() private safeUrl: SafeurlPipe,
    public detectChange: ChangeDetectorRef
  ) {}

  /**
   * Angular lifecycle hook invoked once after component or directive inputs are initialized.
   * @zh Angular 生命周期钩子：在组件或指令的输入属性初始化完成后调用一次。
   */
  ngOnInit(): void {
    this.initialized = true;
    this.mountDynamicComponent();
  }

  /**
   * Angular lifecycle hook invoked when one or more data-bound input properties change.
   * @zh Angular 生命周期钩子：当一个或多个数据绑定输入属性发生变化时调用。
   */
  ngOnChanges(changes: SimpleChanges): void {
    if (!this.initialized) {
      return;
    }
    if (changes['tmpl'] || changes['extraImports']) {
      this.mountDynamicComponent();
      return;
    }
    if (changes['data'] && this.componentRef) {
      this.componentRef.setInput('data', this.data);
      this.componentRef.instance.data = this.data;
      this.componentRef.changeDetectorRef.detectChanges();
    }
  }

  /**
   * Angular lifecycle hook invoked just before the component, directive, or service is destroyed to release subscriptions and resources.
   * @zh Angular 生命周期钩子：在组件、指令或服务销毁前调用，用于释放订阅与清理资源。
   */
  ngOnDestroy(): void {
    if (this.componentRef) {
      this.componentRef.destroy();
      this.componentRef = undefined;
    }
  }

  /**
   * Compiles and mounts the dynamic component into `viewRef` using the current `tmpl`, `extraImports`, and `data`.
   * @zh 使用当前的 `tmpl`、`extraImports` 与 `data` 编译并将动态组件挂载至 `viewRef`。
   */
  private mountDynamicComponent(): void {
    const rawTemplate = typeof this.tmpl === 'string' ? this.tmpl : '';
    this.template = sanitizeDynamicTemplate(rawTemplate);
    if (this.componentRef) {
      this.componentRef.destroy();
      this.componentRef = undefined;
    }
    const component = getComponentFromTemplate(this.template, this.extraImports);
    this.componentRef = this.viewRef.createComponent(component);
    this.componentRef.setInput('data', this.data);
    // 生产构建（ngDevMode=false）不跑 ɵsetClassMetadata，@Input 元数据没了；setInput 静默落空 —— 再直接赋一次
    this.componentRef.instance.data = this.data;
  }
}

/**
 * Constant `DROP_CONTENT_TAGS` (`ReadonlySet<string>`) listing tags removed together with their inner content in dynamic templates.
 * @zh 常量 `DROP_CONTENT_TAGS`（类型：`ReadonlySet<string>`），定义在动态模板中连同子树一起移除的危险标签集合。
 */
const DROP_CONTENT_TAGS: ReadonlySet<string> = new Set<string>([
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'applet',
  'noscript',
  'noembed',
  'noframes',
  'svg',
  'math',
  'template',
  'base',
  'meta',
  'link',
  'title',
  'textarea',
  'dui-dynamic',
]);

/**
 * Constant `URL_ATTR_NAMES` (`ReadonlySet<string>`) listing HTML attribute names evaluated as URLs.
 * @zh 常量 `URL_ATTR_NAMES`（类型：`ReadonlySet<string>`），定义需按链接地址净化的 HTML 属性名集合。
 */
const URL_ATTR_NAMES: ReadonlySet<string> = new Set<string>([
  'href',
  'src',
  'xlink:href',
  'action',
  'formaction',
  'poster',
  'data',
]);

/**
 * Constant `FORBIDDEN_BINDING_TARGETS` (`ReadonlySet<string>`) listing Angular property binding targets rejected in dynamic templates.
 * @zh 常量 `FORBIDDEN_BINDING_TARGETS`（类型：`ReadonlySet<string>`），定义动态模板中禁止的 Angular 属性绑定目标集合。
 */
const FORBIDDEN_BINDING_TARGETS: ReadonlySet<string> = new Set<string>([
  'innerhtml',
  'outerhtml',
  'srcdoc',
  'attr.srcdoc',
]);

/**
 * Constant `FORBIDDEN_TEMPLATE_IDENTIFIERS` (`ReadonlySet<string>`) listing identifiers and property names forbidden in dynamic template expressions.
 * @zh 常量 `FORBIDDEN_TEMPLATE_IDENTIFIERS`（类型：`ReadonlySet<string>`），定义动态模板表达式中禁止访问的标识符与属性名集合。
 */
const FORBIDDEN_TEMPLATE_IDENTIFIERS: ReadonlySet<string> = new Set<string>([
  'constructor',
  '__proto__',
  'prototype',
  '__defineGetter__',
  '__defineSetter__',
  '__lookupGetter__',
  '__lookupSetter__',
  '$event',
  '$any',
  'ownerDocument',
  'defaultView',
  'window',
  'document',
  'globalThis',
  'self',
  'top',
  'parent',
  'frames',
  'opener',
  'eval',
  'Function',
  'localStorage',
  'sessionStorage',
  'indexedDB',
  'cookie',
  'fetch',
  'XMLHttpRequest',
  'WebSocket',
  'location',
  'alert',
  'confirm',
  'prompt',
  '__ngContext__',
  '_lView',
  '_tView',
  'nativeElement',
  'viewContainerRef',
  'elementRef',
  'injector',
  'safeurl',
]);

/**
 * Constant `ALLOWED_TEMPLATE_METHODS` (`ReadonlySet<string>`) listing pure primitive methods allowed in dynamic template expressions.
 * @zh 常量 `ALLOWED_TEMPLATE_METHODS`（类型：`ReadonlySet<string>`），定义动态模板表达式中放行的纯数据方法白名单。
 */
const ALLOWED_TEMPLATE_METHODS: ReadonlySet<string> = new Set<string>([
  'trim',
  'toLowerCase',
  'toUpperCase',
  'startsWith',
  'endsWith',
  'includes',
  'indexOf',
  'slice',
  'substring',
  'join',
  'toFixed',
]);

/**
 * Constant `SAFE_DATA_IMAGE_RE` (`RegExp`) matching allowed base64 raster image data URLs.
 * @zh 常量 `SAFE_DATA_IMAGE_RE`（类型：`RegExp`），匹配允许的 Base64 位图 data URL。
 */
const SAFE_DATA_IMAGE_RE = /^data:image\/(?:png|jpeg|jpg|gif|webp);base64,[a-z0-9+/=\s]+$/i;

/**
 * Constant `UNSAFE_STYLE_RE` (`RegExp`) matching dangerous CSS constructs in inline style attributes.
 * @zh 常量 `UNSAFE_STYLE_RE`（类型：`RegExp`），匹配内联样式中的危险 CSS 构造。
 */
const UNSAFE_STYLE_RE = /expression\s*\(|javascript\s*:|vbscript\s*:|@import|behavior\s*:|-moz-binding|url\s*\(\s*['"]?\s*(?:javascript:|vbscript:|data:(?!image\/(?:png|jpeg|jpg|gif|webp);base64))/i;

/**
 * Constant `SYNTAX_ENTITY_RE` (`RegExp`) matching HTML entities that decode to Angular template syntax characters (`{`, `}`, `@`).
 * @zh 常量 `SYNTAX_ENTITY_RE`（类型：`RegExp`），匹配会解码为 Angular 模板语法字符（`{`、`}`、`@`）的 HTML 实体。
 */
const SYNTAX_ENTITY_RE = /&(?:#0*(?:123|125|64)|#x0*(?:7b|7d|40)|lcub|lbrace|rcub|rbrace|commat);/gi;

/**
 * Executes `decodeHtmlEntities` to decode numeric and common named HTML entities for security inspection.
 * @zh 执行 `decodeHtmlEntities`，对数值与常见命名 HTML 实体解码以进行安全校验。
 * @param input - input parameter (`string`) / 输入字符串参数（`string`）
 * @returns Result of type `string` / 类型为 `string` 的返回值
 */
function decodeHtmlEntities(input: string): string {
  return input.replace(/&(?:#(\d+)|#x([0-9a-fA-F]+)|([a-zA-Z]+));/g, (match, dec: string | undefined, hex: string | undefined, named: string | undefined) => {
    if (dec) {
      const code = parseInt(dec, 10);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    }
    if (hex) {
      const code = parseInt(hex, 16);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    }
    switch ((named ?? '').toLowerCase()) {
      case 'amp': return '&';
      case 'lt': return '<';
      case 'gt': return '>';
      case 'quot': return '"';
      case 'apos': return '\'';
      case 'colon': return ':';
      case 'tab': return '\t';
      case 'newline': return '\n';
      case 'lcub':
      case 'lbrace': return '{';
      case 'rcub':
      case 'rbrace': return '}';
      case 'commat': return '@';
      default: return match;
    }
  });
}

/**
 * Executes `isUnsafeUrlValue` to detect executable or dangerous URL schemes after entity decoding.
 * @zh 执行 `isUnsafeUrlValue`，在解码实体后检测危险或可执行的 URL 协议。
 * @param value - value parameter (`string`) / URL 值参数（`string`）
 * @returns Result of type `boolean` / 类型为 `boolean` 的返回值
 */
function isUnsafeUrlValue(value: string): boolean {
  const decoded = decodeHtmlEntities(value);
  if (isScriptUrl(decoded)) {
    return true;
  }
  const normalized = decoded.replace(/[\u0000-\u0020\u007f-\u00a0\ufeff]/g, '').toLowerCase();
  if (normalized.startsWith('data:') && !SAFE_DATA_IMAGE_RE.test(normalized)) {
    return true;
  }
  return false;
}

/**
 * Executes `findMatchingDelimiter` to find the closing delimiter index while skipping quoted strings.
 * @zh 执行 `findMatchingDelimiter`，在跳过字符串字面量的前提下查找配对闭合分隔符的位置。
 * @param src - src parameter (`string`) / 源字符串参数（`string`）
 * @param openIdx - openIdx parameter (`number`) / 起始分隔符下标参数（`number`）
 * @param openCh - openCh parameter (`string`) / 起始字符参数（`string`）
 * @param closeCh - closeCh parameter (`string`) / 闭合字符参数（`string`）
 * @returns Result of type `number` / 类型为 `number` 的返回值
 */
function findMatchingDelimiter(src: string, openIdx: number, openCh: string, closeCh: string): number {
  let depth = 0;
  let quote = '';
  for (let i = openIdx; i < src.length; i++) {
    const ch = src[i];
    if (quote) {
      if (ch === '\\') {
        i++;
      } else if (ch === quote) {
        quote = '';
      }
    } else if (ch === '\'' || ch === '"') {
      quote = ch;
    } else if (ch === openCh) {
      depth++;
    } else if (ch === closeCh) {
      depth--;
      if (depth === 0) {
        return i;
      }
    }
  }
  return -1;
}

/**
 * Executes `isSafeAngularTemplateExpr` to validate an Angular template expression against CSTI / prototype / global escape vectors.
 * @zh 执行 `isSafeAngularTemplateExpr`，校验 Angular 模板表达式是否包含模板注入、原型链逃逸或全局对象访问。
 * @param rawExpr - rawExpr parameter (`string`) / 原始表达式参数（`string`）
 * @param allowStructural - allowStructural parameter (`boolean`) / 是否允许结构指令语法参数（`boolean`）
 * @returns Result of type `boolean` / 类型为 `boolean` 的返回值
 */
function isSafeAngularTemplateExpr(rawExpr: string, allowStructural: boolean): boolean {
  const expr = decodeHtmlEntities(rawExpr).trim();
  if (!expr || expr.length > 2048) {
    return false;
  }
  let i = 0;
  const n = expr.length;
  let bracketDepth = 0;
  let prevToken = '';
  let prevWasDot = false;

  while (i < n) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '`') {
      return false;
    }
    if (ch === '\'' || ch === '"') {
      const quote = ch;
      i++;
      let strVal = '';
      let closed = false;
      while (i < n) {
        const c = expr[i];
        if (c === '\\') {
          i++;
          if (i >= n) {
            return false;
          }
          strVal += expr[i++];
        } else if (c === quote) {
          closed = true;
          i++;
          break;
        } else {
          strVal += c;
          i++;
        }
      }
      if (!closed) {
        return false;
      }
      if (bracketDepth > 0 && FORBIDDEN_TEMPLATE_IDENTIFIERS.has(strVal)) {
        return false;
      }
      prevToken = 'string';
      prevWasDot = false;
      continue;
    }
    if (ch === ';') {
      if (!allowStructural) {
        return false;
      }
      i++;
      prevToken = ';';
      prevWasDot = false;
      continue;
    }
    if (ch === '[') {
      bracketDepth++;
      i++;
      prevToken = '[';
      prevWasDot = false;
      continue;
    }
    if (ch === ']') {
      bracketDepth = Math.max(0, bracketDepth - 1);
      i++;
      prevToken = ']';
      prevWasDot = false;
      continue;
    }
    if (ch === '(') {
      // Allow grouping parens, or whitelisted safe method calls (e.g. `.trim()`), reject arbitrary calls
      if (prevToken === 'ident' || prevToken === ']' || prevToken === ')') {
        return false;
      }
      i++;
      prevToken = '(';
      prevWasDot = false;
      continue;
    }
    if (ch === ')') {
      i++;
      prevToken = ')';
      prevWasDot = false;
      continue;
    }
    if ((ch === '?' && expr[i + 1] === '.') || ch === '.') {
      i += ch === '?' ? 2 : 1;
      prevToken = '.';
      prevWasDot = true;
      continue;
    }
    if (ch === '=' && expr[i + 1] !== '=' && expr[i - 1] !== '!' && expr[i - 1] !== '<' && expr[i - 1] !== '>' && expr[i - 1] !== '=') {
      if (!allowStructural || expr[i + 1] === '>') {
        return false;
      }
      i++;
      prevToken = '=';
      prevWasDot = false;
      continue;
    }
    if (/[A-Za-z_$\p{L}]/u.test(ch)) {
      const start = i;
      i++;
      while (i < n && /[A-Za-z0-9_$\p{L}\p{Nd}]/u.test(expr[i])) {
        i++;
      }
      const ident = expr.slice(start, i);
      if (FORBIDDEN_TEMPLATE_IDENTIFIERS.has(ident)) {
        return false;
      }
      if (ident === 'new' || ident === 'function' || ident === 'this' || ident === 'import') {
        return false;
      }
      let nextNonSpace = i;
      while (nextNonSpace < n && /\s/.test(expr[nextNonSpace])) {
        nextNonSpace++;
      }
      if (expr[nextNonSpace] === '(') {
        if (!prevWasDot || !ALLOWED_TEMPLATE_METHODS.has(ident)) {
          return false;
        }
        prevToken = 'allowedMethod';
      } else {
        prevToken = 'ident';
      }
      prevWasDot = false;
      continue;
    }
    i++;
    prevToken = ch;
    prevWasDot = false;
  }
  return true;
}

/**
 * Executes `sanitizeInterpolationsInText` to validate `{{ ... }}` interpolations and neutralize entity-encoded syntax characters.
 * @zh 执行 `sanitizeInterpolationsInText`，校验 `{{ ... }}` 插值表达式并转义实体编码的模板语法字符。
 * @param text - text parameter (`string`) / 文本参数（`string`）
 * @returns Result of type `string` / 类型为 `string` 的返回值
 */
function sanitizeInterpolationsInText(text: string): string {
  let out = '';
  let i = 0;
  while (i < text.length) {
    if (text[i] === '{' && text[i + 1] === '{') {
      const closeIdx = findMatchingDelimiter(text, i, '{', '}');
      if (closeIdx !== -1 && text[closeIdx - 1] === '}') {
        const inner = text.slice(i + 2, closeIdx - 1);
        if (isSafeAngularTemplateExpr(inner, false)) {
          out += text.slice(i, closeIdx + 1);
        }
        i = closeIdx + 1;
        continue;
      }
    }
    out += text[i++];
  }
  return out.replace(SYNTAX_ENTITY_RE, '');
}

/**
 * Executes `sanitizeOpeningTag` to filter dangerous attributes and validate Angular bindings on an opening tag.
 * @zh 执行 `sanitizeOpeningTag`，过滤开标签上的危险属性并校验 Angular 绑定表达式。
 * @param tagName - tagName parameter (`string`) / 标签名参数（`string`）
 * @param attrSlice - attrSlice parameter (`string`) / 属性片段参数（`string`）
 * @param selfClosing - selfClosing parameter (`boolean`) / 是否自闭合参数（`boolean`）
 * @returns Result of type `string` / 类型为 `string` 的返回值
 */
function sanitizeOpeningTag(tagName: string, attrSlice: string, selfClosing: boolean): string {
  const safeAttrs: string[] = [];
  let i = 0;
  const n = attrSlice.length;

  while (i < n) {
    while (i < n && /\s/.test(attrSlice[i])) {
      i++;
    }
    if (i >= n) {
      break;
    }
    const nameStart = i;
    while (i < n && !/[\s=/>]/.test(attrSlice[i])) {
      i++;
    }
    const attrName = attrSlice.slice(nameStart, i);
    if (!attrName) {
      i++;
      continue;
    }
    while (i < n && /\s/.test(attrSlice[i])) {
      i++;
    }
    let hasValue = false;
    let quote = '"';
    let attrVal = '';
    if (i < n && attrSlice[i] === '=') {
      hasValue = true;
      i++;
      while (i < n && /\s/.test(attrSlice[i])) {
        i++;
      }
      if (i < n && (attrSlice[i] === '"' || attrSlice[i] === '\'')) {
        quote = attrSlice[i++];
        const valStart = i;
        while (i < n && attrSlice[i] !== quote) {
          i++;
        }
        attrVal = attrSlice.slice(valStart, i);
        if (i < n) {
          i++;
        }
      } else {
        const valStart = i;
        while (i < n && !/[\s>]/.test(attrSlice[i])) {
          i++;
        }
        attrVal = attrSlice.slice(valStart, i);
      }
    }

    const lower = attrName.toLowerCase();
    // Block DOM on* handlers, Angular (event)/on-event/[(twoWay)]/bindon-twoWay, template refs #ref/ref-*, and srcdoc
    if (
      lower.startsWith('on') ||
      lower.startsWith('(') ||
      lower.startsWith('[(') ||
      lower.startsWith('bindon-') ||
      lower.startsWith('#') ||
      lower.startsWith('ref-') ||
      lower === 'srcdoc'
    ) {
      continue;
    }

    // Angular property binding: [prop] or bind-prop
    const isPropBinding = (attrName.startsWith('[') && attrName.endsWith(']')) || lower.startsWith('bind-');
    if (isPropBinding) {
      const target = attrName.startsWith('[') ? lower.slice(1, -1) : lower.slice(5);
      if (
        FORBIDDEN_BINDING_TARGETS.has(target) ||
        target.startsWith('attr.on') ||
        target.includes('innerhtml') ||
        target.includes('outerhtml')
      ) {
        continue;
      }
      if (hasValue && !isSafeAngularTemplateExpr(attrVal, false)) {
        continue;
      }
      safeAttrs.push(hasValue ? `${attrName}=${quote}${attrVal}${quote}` : attrName);
      continue;
    }

    // Angular structural directive: *ngIf, *ngFor, *ngSwitchCase, *ngSwitchDefault
    if (attrName.startsWith('*')) {
      if (hasValue) {
        const isLoop = lower === '*ngfor';
        if (!isSafeAngularTemplateExpr(attrVal, isLoop)) {
          if (lower === '*ngif' || lower === '*ngswitchcase') {
            safeAttrs.push(`${attrName}="false"`);
          }
          continue;
        }
        safeAttrs.push(`${attrName}=${quote}${attrVal}${quote}`);
      } else {
        safeAttrs.push(attrName);
      }
      continue;
    }

    // URL attributes
    if (URL_ATTR_NAMES.has(lower)) {
      if (hasValue) {
        const cleanVal = sanitizeInterpolationsInText(attrVal);
        if (isUnsafeUrlValue(cleanVal)) {
          continue;
        }
        safeAttrs.push(`${attrName}=${quote}${cleanVal}${quote}`);
      }
      continue;
    }

    // Inline style attribute
    if (lower === 'style') {
      if (hasValue) {
        const cleanVal = sanitizeInterpolationsInText(attrVal);
        if (UNSAFE_STYLE_RE.test(decodeHtmlEntities(cleanVal))) {
          continue;
        }
        safeAttrs.push(`${attrName}=${quote}${cleanVal}${quote}`);
      }
      continue;
    }

    // Standard static HTML attribute
    if (hasValue) {
      const cleanVal = sanitizeInterpolationsInText(attrVal);
      safeAttrs.push(`${attrName}=${quote}${cleanVal}${quote}`);
    } else {
      safeAttrs.push(attrName);
    }
  }

  const attrsOut = safeAttrs.length > 0 ? ' ' + safeAttrs.join(' ') : '';
  return `<${tagName}${attrsOut}${selfClosing ? ' />' : '>'}`;
}

/**
 * Executes `sanitizeDynamicTemplate` to sanitize an Angular template string before runtime JIT compilation.
 * @zh 执行 `sanitizeDynamicTemplate`，在运行时 JIT 编译前对动态 Angular 模板字符串执行真实安全净化。
 * @param raw - raw parameter (`string`) / 原始模板字符串参数（`string`）
 * @returns Result of type `string` / 类型为 `string` 的返回值
 */
function sanitizeDynamicTemplate(raw: string): string {
  if (!raw) {
    return '';
  }
  // Remove HTML comments to prevent parser-confusion / mXSS
  const src = raw.replace(/<!--[\s\S]*?-->/g, '');
  let out = '';
  let i = 0;
  const n = src.length;

  while (i < n) {
    const ch = src[i];

    // Angular interpolation {{ ... }}
    if (ch === '{' && src[i + 1] === '{') {
      const closeIdx = findMatchingDelimiter(src, i, '{', '}');
      if (closeIdx !== -1 && src[closeIdx - 1] === '}') {
        const inner = src.slice(i + 2, closeIdx - 1);
        if (isSafeAngularTemplateExpr(inner, false)) {
          out += src.slice(i, closeIdx + 1);
        }
        i = closeIdx + 1;
        continue;
      }
    }

    // Angular @if / @else if / @for / @switch / @case control-flow headers
    if (ch === '@') {
      const blockMatch = /^@(if|else\s+if|for|switch|case)\s*\(/.exec(src.slice(i));
      if (blockMatch) {
        const parenOpen = i + blockMatch[0].length - 1;
        const parenClose = findMatchingDelimiter(src, parenOpen, '(', ')');
        if (parenClose !== -1) {
          const cond = src.slice(parenOpen + 1, parenClose);
          const isFor = blockMatch[1] === 'for';
          if (isSafeAngularTemplateExpr(cond, isFor)) {
            out += src.slice(i, parenClose + 1);
          } else {
            out += '&#64;' + src.slice(i + 1, parenClose + 1);
          }
          i = parenClose + 1;
          continue;
        }
      }
    }

    // HTML / component tags
    if (ch === '<') {
      // Closing tag </tag>
      const closeMatch = /^<\/([A-Za-z][A-Za-z0-9:-]*)\s*>/.exec(src.slice(i));
      if (closeMatch) {
        const tagLower = closeMatch[1].toLowerCase();
        if (!DROP_CONTENT_TAGS.has(tagLower)) {
          out += closeMatch[0];
        }
        i += closeMatch[0].length;
        continue;
      }

      // Opening tag <tag ...>
      const openNameMatch = /^<([A-Za-z][A-Za-z0-9:-]*)(?=[\s/>]|$)/.exec(src.slice(i));
      if (openNameMatch) {
        const tagName = openNameMatch[1];
        const tagLower = tagName.toLowerCase();
        let j = i + openNameMatch[0].length;
        let quote = '';
        while (j < n) {
          const c = src[j];
          if (quote) {
            if (c === quote) {
              quote = '';
            }
          } else if (c === '"' || c === '\'') {
            quote = c;
          } else if (c === '>') {
            break;
          }
          j++;
        }
        if (j >= n) {
          // Unclosed tag: escape '<' to prevent mXSS
          out += '&lt;';
          i++;
          continue;
        }

        const rawInside = src.slice(i + openNameMatch[0].length, j);
        const selfClosing = /\/\s*$/.test(rawInside);
        const attrSlice = selfClosing ? rawInside.replace(/\/\s*$/, '') : rawInside;

        if (DROP_CONTENT_TAGS.has(tagLower)) {
          i = j + 1;
          if (!selfClosing) {
            // Skip everything up to the matching closing tag (supports nested same-name tags)
            let depth = 1;
            const tagRe = new RegExp(`<(\\/?)${tagLower}(?=[\\s/>])`, 'gi');
            tagRe.lastIndex = i;
            let m: RegExpExecArray | null = tagRe.exec(src);
            while (m !== null && depth > 0) {
              const gt = src.indexOf('>', m.index);
              if (gt === -1) {
                i = n;
                break;
              }
              if (m[1] === '/') {
                depth--;
                if (depth === 0) {
                  i = gt + 1;
                  break;
                }
              } else {
                const isSelf = /\/\s*$/.test(src.slice(m.index, gt));
                if (!isSelf) {
                  depth++;
                }
              }
              tagRe.lastIndex = gt + 1;
              m = tagRe.exec(src);
            }
            if (depth > 0) {
              i = n;
            }
          }
          continue;
        }

        out += sanitizeOpeningTag(tagName, attrSlice, selfClosing);
        i = j + 1;
        continue;
      }
    }

    // Neutralize entity-encoded Angular syntax characters outside valid interpolations
    if (ch === '&') {
      const entityMatch = /^&(?:#0*(?:123|125|64)|#x0*(?:7b|7d|40)|lcub|lbrace|rcub|rbrace|commat);/i.exec(src.slice(i, i + 20));
      if (entityMatch) {
        i += entityMatch[0].length;
        continue;
      }
    }

    out += ch;
    i++;
  }

  return out;
}

/**
 * Executes `getComponentFromTemplate` to compile an ad-hoc standalone component for `template` and `extraImports`.
 * @zh 执行 `getComponentFromTemplate`，根据模板字符串与额外导入项动态编译组件类型。
 * @param template - template parameter (`string`) / 模板参数（`string`）
 * @param extraImports - extraImports parameter (`readonly Type<unknown>[]`) / 额外导入列表参数（`readonly Type<unknown>[]`）
 * @returns Result of type `Type<{ data: unknown; }>` / 类型为 `Type<{ data: unknown; }>` 的返回值
 */
function getComponentFromTemplate(
  template: string,
  extraImports: ReadonlyArray<Type<unknown>> = []
): Type<{ data: unknown }> {
  @Component({
    template: '',
    standalone: false,
    changeDetection: ChangeDetectionStrategy.Default,
  })
  class CustomComponent {
    /**
     * Input property `data` (`unknown`) configuring data (default: `{}`).
     * @zh 输入属性 `data`（类型：`unknown`），用于配置上下文数据（默认值：`{}`）。
     */
    @Input() data: unknown = {};
  }

  const mergedImports: Type<unknown>[] = [
    ...DYNAMIC_COMMON_IMPORTS,
    ...(extraImports ?? []).filter(
      (item): item is Type<unknown> => Boolean(item) && item !== SafeurlPipe
    ),
  ];

  // inputs 要显式写：@Input() 装饰器的元数据只在开发模式下由 ɵsetClassMetadata 补上，生产构建里运行时编译的组件
  // 没有 data 输入，模板里 {{data.x}} 全是空（2026-10-22：平台看板卡片在生产构建里一片空白）
  ɵcompileComponent(CustomComponent, {
    template,
    standalone: true,
    changeDetection: ChangeDetectionStrategy.Default,
    imports: mergedImports,
    inputs: ['data'],
  });
  return CustomComponent;
}

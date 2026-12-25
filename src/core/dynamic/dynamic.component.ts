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
  'frame',
  'frameset',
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
  'xmp',
  'plaintext',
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
  'style.behavior',
  'style.-moz-binding',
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
 * Constant `FORBIDDEN_EXPR_KEYWORDS` (`ReadonlySet<string>`) listing JavaScript keywords forbidden as standalone identifiers in dynamic template expressions.
 * @zh 常量 `FORBIDDEN_EXPR_KEYWORDS`（类型：`ReadonlySet<string>`），定义动态模板表达式中禁止作为独立标识符出现的 JavaScript 关键字集合。
 */
const FORBIDDEN_EXPR_KEYWORDS: ReadonlySet<string> = new Set<string>([
  'new',
  'function',
  'this',
  'import',
  'class',
  'delete',
  'void',
  'in',
  'instanceof',
  'typeof',
  'return',
  'throw',
  'var',
  'let',
  'const',
  'arguments',
  'super',
  'yield',
  'await',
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
 * Constant `NG_FOR_CONTEXT_VARS` (`ReadonlySet<string>`) listing built-in `*ngFor` context variable names.
 * @zh 常量 `NG_FOR_CONTEXT_VARS`（类型：`ReadonlySet<string>`），定义 `*ngFor` 内置上下文变量名集合。
 */
const NG_FOR_CONTEXT_VARS: ReadonlySet<string> = new Set<string>([
  'index',
  'count',
  'first',
  'last',
  'even',
  'odd',
]);

/**
 * Constant `FOR_BLOCK_CONTEXT_VARS` (`ReadonlySet<string>`) listing built-in `@for` context variable names.
 * @zh 常量 `FOR_BLOCK_CONTEXT_VARS`（类型：`ReadonlySet<string>`），定义 `@for` 内置上下文变量名集合。
 */
const FOR_BLOCK_CONTEXT_VARS: ReadonlySet<string> = new Set<string>([
  '$index',
  '$count',
  '$first',
  '$last',
  '$even',
  '$odd',
]);

/**
 * Constant `SAFE_HTML_ENTITIES` (`ReadonlySet<string>`) listing benign named HTML entities preserved verbatim in sanitized templates.
 * @zh 常量 `SAFE_HTML_ENTITIES`（类型：`ReadonlySet<string>`），定义净化模板中可安全保留的常见命名 HTML 实体集合。
 */
const SAFE_HTML_ENTITIES: ReadonlySet<string> = new Set<string>(
  (
    'nbsp amp lt gt quot apos copy reg trade hellip mdash ndash middot bull times divide laquo raquo lsaquo rsaquo lsquo rsquo ' +
    'ldquo rdquo sbquo bdquo ensp emsp thinsp shy zwnj zwj deg plusmn sup1 sup2 sup3 frac12 frac14 frac34 micro permil euro yen ' +
    'pound cent sect para larr uarr rarr darr harr crarr infin ne le ge asymp sum radic alpha beta gamma delta Delta omega Omega ' +
    'pi sigma lambda theta mu rho phi tau eta dagger Dagger prime Prime iexcl iquest ordm ordf not acute cedil uml macr curren brvbar ' +
    'spades clubs hearts diams loz check'
  ).split(' ')
);

/**
 * Constant `SYNTAX_NAMED_ENTITIES` (`Readonly<Record<string, string>>`) mapping named HTML entities that decode to Angular template syntax characters.
 * @zh 常量 `SYNTAX_NAMED_ENTITIES`（类型：`Readonly<Record<string, string>>`），映射会解码为 Angular 模板语法字符的命名 HTML 实体。
 */
const SYNTAX_NAMED_ENTITIES: Readonly<Record<string, string>> = {
  lcub: '{',
  lbrace: '{',
  rcub: '}',
  rbrace: '}',
  commat: '@',
};

/**
 * Constant `CONTROL_FLOW_HEADER_RE` (`RegExp`) matching strictly allowlisted Angular control-flow block names.
 * @zh 常量 `CONTROL_FLOW_HEADER_RE`（类型：`RegExp`），严格匹配白名单内允许的 Angular 控制流块名称。
 */
const CONTROL_FLOW_HEADER_RE = /^@(if|else\s+if|else|for|empty|switch|case|default)(?=[\s({])/;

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
 * Constant `MAX_TEMPLATE_EXPR_LENGTH` (`2048`) bounding dynamic template expression length.
 * @zh 常量 `MAX_TEMPLATE_EXPR_LENGTH`（类型：`2048`），限制动态模板表达式最大字符长度。
 */
const MAX_TEMPLATE_EXPR_LENGTH = 2048;

/**
 * Constant `MAX_TEMPLATE_EXPR_DEPTH` (`32`) bounding AST nesting depth in dynamic template expressions.
 * @zh 常量 `MAX_TEMPLATE_EXPR_DEPTH`（类型：`32`），限制动态模板表达式语法树最大嵌套深度。
 */
const MAX_TEMPLATE_EXPR_DEPTH = 32;

/**
 * Type `TemplateExprTokenKind` defining lexical token kinds for the strict Angular template expression parser.
 * @zh 类型 `TemplateExprTokenKind`，定义严格 Angular 模板表达式解析器的词法记号类别。
 */
type TemplateExprTokenKind = 'number' | 'string' | 'ident' | 'op' | 'punct';

/**
 * Interface `TemplateExprToken` representing a single token in a dynamic Angular template expression.
 * @zh 接口 `TemplateExprToken`，表示动态 Angular 模板表达式中的单个词法记号。
 */
interface TemplateExprToken {
  readonly kind: TemplateExprTokenKind;
  readonly value: string;
}

/**
 * Type `TemplateExprNode` representing an allowlisted AST node produced by the strict dynamic template expression parser.
 * @zh 类型 `TemplateExprNode`，表示严格动态模板表达式解析器生成的白名单抽象语法树节点。
 */
type TemplateExprNode =
  | { readonly kind: 'number'; readonly raw: string }
  | { readonly kind: 'string'; readonly value: string }
  | { readonly kind: 'keyword'; readonly value: 'true' | 'false' | 'null' | 'undefined' }
  | { readonly kind: 'ident'; readonly name: string }
  | { readonly kind: 'array'; readonly items: ReadonlyArray<TemplateExprNode> }
  | { readonly kind: 'object'; readonly entries: ReadonlyArray<{ readonly key: string; readonly quoted: boolean; readonly value: TemplateExprNode }> }
  | { readonly kind: 'unary'; readonly op: '!' | '+' | '-'; readonly arg: TemplateExprNode }
  | { readonly kind: 'binary'; readonly op: string; readonly left: TemplateExprNode; readonly right: TemplateExprNode }
  | { readonly kind: 'conditional'; readonly test: TemplateExprNode; readonly consequent: TemplateExprNode; readonly alternate: TemplateExprNode }
  | { readonly kind: 'member'; readonly object: TemplateExprNode; readonly property: string; readonly safe: boolean }
  | { readonly kind: 'index'; readonly object: TemplateExprNode; readonly key: TemplateExprNode; readonly safe: boolean }
  | { readonly kind: 'methodCall'; readonly object: TemplateExprNode; readonly method: string; readonly args: ReadonlyArray<TemplateExprNode>; readonly safe: boolean }
  | { readonly kind: 'pipe'; readonly value: TemplateExprNode; readonly name: string; readonly args: ReadonlyArray<TemplateExprNode> };

/**
 * Executes `escapeLiteralTemplateChar` to escape standalone HTML and Angular template syntax characters so dropped constructs can never recombine into active markup or template syntax.
 * @zh 执行 `escapeLiteralTemplateChar`，将独立出现的 HTML 与 Angular 模板语法字符转义，确保丢弃标签或实体后不会重新拼合为可执行语法。
 * @param ch - ch parameter (`string`) / 待转义的单字符参数（`string`）
 * @param inAttr - inAttr parameter (`boolean`) / 是否处于属性值上下文（`boolean`）
 * @returns Result of type `string` / 类型为 `string` 的返回值
 */
function escapeLiteralTemplateChar(ch: string, inAttr: boolean): string {
  switch (ch) {
    case '{':
      return "{{'\\u007b'}}";
    case '}':
      return "{{'\\u007d'}}";
    case '@':
      return '&#64;';
    case '<':
      return '&lt;';
    case '>':
      return '&gt;';
    case '"':
      return inAttr ? '&quot;' : '"';
    case '&':
      return '&amp;';
    default:
      return ch;
  }
}

/**
 * Executes `decodeSafeNamedEntity` to map a safe named HTML entity to its representative character for URL/style inspection.
 * @zh 执行 `decodeSafeNamedEntity`，将安全命名 HTML 实体还原为字符以便 URL 与样式安全检查。
 * @param name - name parameter (`string`) / 实体名称参数（`string`）
 * @returns Result of type `string` / 类型为 `string` 的返回值
 */
function decodeSafeNamedEntity(name: string): string {
  switch (name) {
    case 'amp':
      return '&';
    case 'lt':
      return '<';
    case 'gt':
      return '>';
    case 'quot':
      return '"';
    case 'apos':
      return '\'';
    case 'nbsp':
      return ' ';
    default:
      return `&${name};`;
  }
}

/**
 * Executes `readTemplateEntity` to consume one `&...;` entity and emit a recombination-proof representation.
 * @zh 执行 `readTemplateEntity`，读取单个 `&...;` 实体并输出不可重拼的安全形式。
 * @param src - src parameter (`string`) / 源字符串参数（`string`）
 * @param i - i parameter (`number`) / 当前 `&` 起始下标（`number`）
 * @param inAttr - inAttr parameter (`boolean`) / 是否处于属性值上下文（`boolean`）
 * @returns Result of type `{ out: string; plain: string; length: number }` / 实体转换结果
 */
function readTemplateEntity(src: string, i: number, inAttr: boolean): { out: string; plain: string; length: number } {
  const m = /^&(?:#(\d{1,7})|#[xX]([0-9a-fA-F]{1,6})|([A-Za-z][A-Za-z0-9]{1,31}));/.exec(src.slice(i, i + 40));
  if (!m) {
    return { out: '&amp;', plain: '&', length: 1 };
  }
  if (m[3]) {
    const syntaxChar = SYNTAX_NAMED_ENTITIES[m[3].toLowerCase()];
    if (syntaxChar) {
      return { out: escapeLiteralTemplateChar(syntaxChar, inAttr), plain: syntaxChar, length: m[0].length };
    }
    if (SAFE_HTML_ENTITIES.has(m[3])) {
      return { out: m[0], plain: decodeSafeNamedEntity(m[3]), length: m[0].length };
    }
    return { out: '&amp;', plain: '&', length: 1 };
  }
  const code = m[1] ? parseInt(m[1], 10) : parseInt(m[2], 16);
  if (code === 0 || code > 0x10ffff) {
    return { out: '', plain: '', length: m[0].length };
  }
  const decodedChar = String.fromCodePoint(code);
  const out = '{}@<>"&'.includes(decodedChar)
    ? escapeLiteralTemplateChar(decodedChar, inAttr)
    : `&#${code};`;
  return { out, plain: decodedChar, length: m[0].length };
}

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
 * Executes `isSafeTemplateIdent` to verify an identifier is syntactically valid and not forbidden.
 * @zh 执行 `isSafeTemplateIdent`，校验标识符格式合法且不在禁用列表或保留关键字集合内。
 * @param name - name parameter (`string`) / 标识符名称参数（`string`）
 * @returns Result of type `boolean` / 类型为 `boolean` 的返回值
 */
function isSafeTemplateIdent(name: string): boolean {
  return (
    /^[A-Za-z_$\p{L}][A-Za-z0-9_$\p{L}\p{Nd}]*$/u.test(name) &&
    !FORBIDDEN_TEMPLATE_IDENTIFIERS.has(name) &&
    !FORBIDDEN_EXPR_KEYWORDS.has(name)
  );
}

/**
 * Executes `printSafeTemplateString` to serialize a string literal with single quotes and `\uXXXX` escaping for special characters.
 * @zh 执行 `printSafeTemplateString`，以单引号输出字符串字面量并对特殊字符采用 `\uXXXX` 转义。
 * @param value - value parameter (`string`) / 字符串值参数（`string`）
 * @returns Result of type `string` / 类型为 `string` 的返回值
 */
function printSafeTemplateString(value: string): string {
  const escaped = value.replace(/[^\p{L}\p{Nd} #%.,:/_+\-()*!?=|]/gu, (ch) =>
    Array.from({ length: ch.length }, (_, idx) =>
      `\\u${ch.charCodeAt(idx).toString(16).padStart(4, '0')}`
    ).join('')
  );
  return `'${escaped}'`;
}

/**
 * Executes `tokenizeTemplateExpr` to convert an Angular template expression into strict lexical tokens.
 * @zh 执行 `tokenizeTemplateExpr`，将 Angular 模板表达式拆分为严格的词法记号序列。
 * @param src - src parameter (`string`) / 源表达式字符串（`string`）
 * @returns Result of type `TemplateExprToken[] | null` / 词法记号数组或失败时返回 `null`
 */
function tokenizeTemplateExpr(src: string): TemplateExprToken[] | null {
  const tokens: TemplateExprToken[] = [];
  let i = 0;
  const n = src.length;

  while (i < n) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // String literal (decodes escape sequences so unicode/hex obfuscation cannot bypass forbidden key checks)
    if (ch === '\'' || ch === '"') {
      const quote = ch;
      i++;
      let val = '';
      let closed = false;
      while (i < n) {
        const c = src[i];
        if (c === '\\') {
          i++;
          if (i >= n) {
            return null;
          }
          const esc = src[i++];
          if (esc === 'n') {
            val += '\n';
          } else if (esc === 'r') {
            val += '\r';
          } else if (esc === 't') {
            val += '\t';
          } else if (esc === 'b') {
            val += '\b';
          } else if (esc === 'f') {
            val += '\f';
          } else if (esc === 'x') {
            const hex = src.slice(i, i + 2);
            if (!/^[0-9a-fA-F]{2}$/.test(hex)) {
              return null;
            }
            val += String.fromCharCode(parseInt(hex, 16));
            i += 2;
          } else if (esc === 'u') {
            if (src[i] === '{') {
              const closeBrace = src.indexOf('}', i + 1);
              if (closeBrace === -1) {
                return null;
              }
              const hex = src.slice(i + 1, closeBrace);
              if (!/^[0-9a-fA-F]{1,6}$/.test(hex)) {
                return null;
              }
              const cp = parseInt(hex, 16);
              if (cp > 0x10ffff) {
                return null;
              }
              val += String.fromCodePoint(cp);
              i = closeBrace + 1;
            } else {
              const hex = src.slice(i, i + 4);
              if (!/^[0-9a-fA-F]{4}$/.test(hex)) {
                return null;
              }
              val += String.fromCharCode(parseInt(hex, 16));
              i += 4;
            }
          } else {
            val += esc;
          }
        } else if (c === quote) {
          closed = true;
          i++;
          break;
        } else {
          val += c;
          i++;
        }
      }
      if (!closed) {
        return null;
      }
      tokens.push({ kind: 'string', value: val });
      continue;
    }

    // Numeric literal (non-negative integer or decimal)
    if (/[0-9]/.test(ch)) {
      const m = /^\d+(?:\.\d+)?/.exec(src.slice(i));
      if (!m) {
        return null;
      }
      tokens.push({ kind: 'number', value: m[0] });
      i += m[0].length;
      continue;
    }

    // Identifier
    if (/[A-Za-z_$\p{L}]/u.test(ch)) {
      const start = i;
      i++;
      while (i < n && /[A-Za-z0-9_$\p{L}\p{Nd}]/u.test(src[i])) {
        i++;
      }
      tokens.push({ kind: 'ident', value: src.slice(start, i) });
      continue;
    }

    // Three-character operators
    const three = src.slice(i, i + 3);
    if (three === '===' || three === '!==') {
      tokens.push({ kind: 'op', value: three });
      i += 3;
      continue;
    }

    // Two-character operators (note: ?. followed by ( is explicitly rejected later by the grammar)
    const two = src.slice(i, i + 2);
    if (
      two === '?.' ||
      two === '??' ||
      two === '||' ||
      two === '&&' ||
      two === '==' ||
      two === '!=' ||
      two === '<=' ||
      two === '>='
    ) {
      tokens.push({ kind: 'op', value: two });
      i += 2;
      continue;
    }

    // Single-character operators and punctuation
    if ('+-*/%!<>?:|'.includes(ch)) {
      tokens.push({ kind: 'op', value: ch });
      i++;
      continue;
    }
    if ('()[]{},.'.includes(ch)) {
      tokens.push({ kind: 'punct', value: ch });
      i++;
      continue;
    }

    // Any other character (including backticks, =, ;, @, #, \, etc.) is rejected
    return null;
  }

  return tokens;
}

/**
 * Class `TemplateExprParser` parsing tokenized Angular template expressions into an allowlisted AST that rejects arbitrary calls, SafeCalls, and dynamic computed indexing.
 * @zh 类 `TemplateExprParser`，将词法记号流解析为白名单抽象语法树，拒绝任意函数调用、安全调用 `?.(` 与动态计算下标索引。
 */
class TemplateExprParser {
  private pos: number = 0;
  private depth: number = 0;

  /**
   * Creates an instance of `TemplateExprParser`.
   * @zh 创建 `TemplateExprParser` 实例。
   * @param tokens - tokens parameter (`readonly TemplateExprToken[]`) / 词法记号列表（`readonly TemplateExprToken[]`）
   */
  constructor(private readonly tokens: ReadonlyArray<TemplateExprToken>) {}

  /**
   * Executes `parse` to parse a complete expression and verify all tokens are consumed.
   * @zh 执行 `parse`，解析完整表达式并校验不存在多余尾随记号。
   * @returns Result of type `TemplateExprNode | null` / 语法树根节点或失败时返回 `null`
   */
  parse(): TemplateExprNode | null {
    if (this.tokens.length === 0) {
      return null;
    }
    const node = this.parsePipe();
    if (!node || this.pos !== this.tokens.length) {
      return null;
    }
    return node;
  }

  private peek(): TemplateExprToken | undefined {
    return this.tokens[this.pos];
  }

  private match(kind: TemplateExprTokenKind, value: string): boolean {
    const tok = this.peek();
    if (tok && tok.kind === kind && tok.value === value) {
      this.pos++;
      return true;
    }
    return false;
  }

  private enter(): boolean {
    this.depth++;
    return this.depth <= MAX_TEMPLATE_EXPR_DEPTH;
  }

  private leave(): void {
    this.depth--;
  }

  private parsePipe(): TemplateExprNode | null {
    let node = this.parseConditional();
    if (!node) {
      return null;
    }
    while (this.match('op', '|')) {
      const nameTok = this.peek();
      if (
        !nameTok ||
        nameTok.kind !== 'ident' ||
        !isSafeTemplateIdent(nameTok.value) ||
        nameTok.value.toLowerCase() === 'safeurl'
      ) {
        return null;
      }
      this.pos++;
      const args: TemplateExprNode[] = [];
      while (this.match('op', ':')) {
        const arg = this.parseConditional();
        if (!arg) {
          return null;
        }
        args.push(arg);
      }
      node = { kind: 'pipe', value: node, name: nameTok.value, args };
    }
    return node;
  }

  private parseConditional(): TemplateExprNode | null {
    if (!this.enter()) {
      return null;
    }
    try {
      const test = this.parseNullish();
      if (!test) {
        return null;
      }
      if (this.match('op', '?')) {
        const consequent = this.parseConditional();
        if (!consequent || !this.match('op', ':')) {
          return null;
        }
        const alternate = this.parseConditional();
        if (!alternate) {
          return null;
        }
        return { kind: 'conditional', test, consequent, alternate };
      }
      return test;
    } finally {
      this.leave();
    }
  }

  private parseNullish(): TemplateExprNode | null {
    let left = this.parseLogicalOr();
    if (!left) {
      return null;
    }
    while (this.match('op', '??')) {
      const right = this.parseLogicalOr();
      if (!right) {
        return null;
      }
      left = { kind: 'binary', op: '??', left, right };
    }
    return left;
  }

  private parseLogicalOr(): TemplateExprNode | null {
    let left = this.parseLogicalAnd();
    if (!left) {
      return null;
    }
    while (this.match('op', '||')) {
      const right = this.parseLogicalAnd();
      if (!right) {
        return null;
      }
      left = { kind: 'binary', op: '||', left, right };
    }
    return left;
  }

  private parseLogicalAnd(): TemplateExprNode | null {
    let left = this.parseEquality();
    if (!left) {
      return null;
    }
    while (this.match('op', '&&')) {
      const right = this.parseEquality();
      if (!right) {
        return null;
      }
      left = { kind: 'binary', op: '&&', left, right };
    }
    return left;
  }

  private parseEquality(): TemplateExprNode | null {
    let left = this.parseRelational();
    if (!left) {
      return null;
    }
    while (true) {
      const tok = this.peek();
      if (tok && tok.kind === 'op' && (tok.value === '===' || tok.value === '!==' || tok.value === '==' || tok.value === '!=')) {
        this.pos++;
        const right = this.parseRelational();
        if (!right) {
          return null;
        }
        left = { kind: 'binary', op: tok.value, left, right };
      } else {
        break;
      }
    }
    return left;
  }

  private parseRelational(): TemplateExprNode | null {
    let left = this.parseAdditive();
    if (!left) {
      return null;
    }
    while (true) {
      const tok = this.peek();
      if (tok && tok.kind === 'op' && (tok.value === '<' || tok.value === '>' || tok.value === '<=' || tok.value === '>=')) {
        this.pos++;
        const right = this.parseAdditive();
        if (!right) {
          return null;
        }
        left = { kind: 'binary', op: tok.value, left, right };
      } else {
        break;
      }
    }
    return left;
  }

  private parseAdditive(): TemplateExprNode | null {
    let left = this.parseMultiplicative();
    if (!left) {
      return null;
    }
    while (true) {
      const tok = this.peek();
      if (tok && tok.kind === 'op' && (tok.value === '+' || tok.value === '-')) {
        this.pos++;
        const right = this.parseMultiplicative();
        if (!right) {
          return null;
        }
        left = { kind: 'binary', op: tok.value, left, right };
      } else {
        break;
      }
    }
    return left;
  }

  private parseMultiplicative(): TemplateExprNode | null {
    let left = this.parseUnary();
    if (!left) {
      return null;
    }
    while (true) {
      const tok = this.peek();
      if (tok && tok.kind === 'op' && (tok.value === '*' || tok.value === '/' || tok.value === '%')) {
        this.pos++;
        const right = this.parseUnary();
        if (!right) {
          return null;
        }
        left = { kind: 'binary', op: tok.value, left, right };
      } else {
        break;
      }
    }
    return left;
  }

  private parseUnary(): TemplateExprNode | null {
    if (!this.enter()) {
      return null;
    }
    try {
      const tok = this.peek();
      if (tok && tok.kind === 'op' && (tok.value === '!' || tok.value === '+' || tok.value === '-')) {
        this.pos++;
        const arg = this.parseUnary();
        if (!arg) {
          return null;
        }
        return { kind: 'unary', op: tok.value, arg };
      }
      return this.parsePostfix();
    } finally {
      this.leave();
    }
  }

  private parsePostfix(): TemplateExprNode | null {
    let node = this.parsePrimary();
    if (!node) {
      return null;
    }

    while (true) {
      const tok = this.peek();
      if (!tok) {
        break;
      }

      // Property access or whitelisted method call: .prop / ?.prop / .method(...) / ?.method(...)
      // Angular SafeCall `?.(` is explicitly rejected because `(` after `?.` is never accepted here.
      if ((tok.kind === 'punct' && tok.value === '.') || (tok.kind === 'op' && tok.value === '?.')) {
        const safe = tok.value === '?.';
        this.pos++;
        const next = this.peek();
        if (safe && next && next.kind === 'punct' && next.value === '[') {
          this.pos++;
          const key = this.parseLiteralIndexKey();
          if (!key || !this.match('punct', ']')) {
            return null;
          }
          node = { kind: 'index', object: node, key, safe: true };
          continue;
        }
        if (!next || next.kind !== 'ident' || FORBIDDEN_TEMPLATE_IDENTIFIERS.has(next.value)) {
          return null;
        }
        const propName = next.value;
        this.pos++;

        if (this.match('punct', '(')) {
          if (!ALLOWED_TEMPLATE_METHODS.has(propName)) {
            return null;
          }
          const args = this.parseArgList();
          if (!args) {
            return null;
          }
          node = { kind: 'methodCall', object: node, method: propName, args, safe };
        } else {
          node = { kind: 'member', object: node, property: propName, safe };
        }
        continue;
      }

      // Strictly literal or $index keyed access: obj[0], obj['safeKey'], obj[$index]
      // Rejects dynamic/computed expressions such as ''['con'+'structor'] or obj[userKey].
      if (tok.kind === 'punct' && tok.value === '[') {
        this.pos++;
        const key = this.parseLiteralIndexKey();
        if (!key || !this.match('punct', ']')) {
          return null;
        }
        node = { kind: 'index', object: node, key, safe: false };
        continue;
      }

      break;
    }

    return node;
  }

  private parseLiteralIndexKey(): TemplateExprNode | null {
    const tok = this.peek();
    if (!tok) {
      return null;
    }
    if (tok.kind === 'number') {
      this.pos++;
      return { kind: 'number', raw: tok.value };
    }
    if (tok.kind === 'string') {
      if (FORBIDDEN_TEMPLATE_IDENTIFIERS.has(tok.value)) {
        return null;
      }
      this.pos++;
      return { kind: 'string', value: tok.value };
    }
    if (tok.kind === 'ident' && tok.value === '$index') {
      this.pos++;
      return { kind: 'ident', name: '$index' };
    }
    return null;
  }

  private parseArgList(): TemplateExprNode[] | null {
    const args: TemplateExprNode[] = [];
    if (this.match('punct', ')')) {
      return args;
    }
    while (true) {
      const arg = this.parsePipe();
      if (!arg) {
        return null;
      }
      args.push(arg);
      if (this.match('punct', ',')) {
        continue;
      }
      if (this.match('punct', ')')) {
        return args;
      }
      return null;
    }
  }

  private parsePrimary(): TemplateExprNode | null {
    if (!this.enter()) {
      return null;
    }
    try {
      const tok = this.peek();
      if (!tok) {
        return null;
      }

      if (tok.kind === 'number') {
        this.pos++;
        return { kind: 'number', raw: tok.value };
      }

      if (tok.kind === 'string') {
        this.pos++;
        return { kind: 'string', value: tok.value };
      }

      if (tok.kind === 'ident') {
        if (tok.value === 'true' || tok.value === 'false' || tok.value === 'null' || tok.value === 'undefined') {
          this.pos++;
          return { kind: 'keyword', value: tok.value };
        }
        if (!isSafeTemplateIdent(tok.value)) {
          return null;
        }
        this.pos++;
        return { kind: 'ident', name: tok.value };
      }

      if (tok.kind === 'punct' && tok.value === '(') {
        this.pos++;
        const inner = this.parsePipe();
        if (!inner || !this.match('punct', ')')) {
          return null;
        }
        return inner;
      }

      if (tok.kind === 'punct' && tok.value === '[') {
        this.pos++;
        const items: TemplateExprNode[] = [];
        if (!this.match('punct', ']')) {
          while (true) {
            const item = this.parsePipe();
            if (!item) {
              return null;
            }
            items.push(item);
            if (this.match('punct', ',')) {
              if (this.match('punct', ']')) {
                break;
              }
              continue;
            }
            if (this.match('punct', ']')) {
              break;
            }
            return null;
          }
        }
        return { kind: 'array', items };
      }

      if (tok.kind === 'punct' && tok.value === '{') {
        this.pos++;
        const entries: Array<{ key: string; quoted: boolean; value: TemplateExprNode }> = [];
        if (!this.match('punct', '}')) {
          while (true) {
            const keyTok = this.peek();
            if (!keyTok) {
              return null;
            }
            let key = '';
            let quoted = false;
            if (keyTok.kind === 'string') {
              if (FORBIDDEN_TEMPLATE_IDENTIFIERS.has(keyTok.value)) {
                return null;
              }
              key = keyTok.value;
              quoted = true;
              this.pos++;
            } else if (keyTok.kind === 'ident') {
              if (!isSafeTemplateIdent(keyTok.value)) {
                return null;
              }
              key = keyTok.value;
              quoted = false;
              this.pos++;
            } else {
              return null;
            }
            if (!this.match('op', ':')) {
              return null;
            }
            const value = this.parseConditional();
            if (!value) {
              return null;
            }
            entries.push({ key, quoted, value });
            if (this.match('punct', ',')) {
              if (this.match('punct', '}')) {
                break;
              }
              continue;
            }
            if (this.match('punct', '}')) {
              break;
            }
            return null;
          }
        }
        return { kind: 'object', entries };
      }

      return null;
    } finally {
      this.leave();
    }
  }
}

/**
 * Executes `printTemplateExprNode` to reprint an allowlisted AST node into a clean, safe Angular expression string.
 * @zh 执行 `printTemplateExprNode`，将白名单抽象语法树节点重新打印为干净且安全的 Angular 表达式字符串。
 * @param node - node parameter (`TemplateExprNode`) / 语法树节点参数（`TemplateExprNode`）
 * @returns Result of type `string` / 类型为 `string` 的返回值
 */
function printTemplateExprNode(node: TemplateExprNode): string {
  const isSimpleHost = (n: TemplateExprNode): boolean =>
    n.kind === 'ident' ||
    n.kind === 'keyword' ||
    n.kind === 'number' ||
    n.kind === 'string' ||
    n.kind === 'array' ||
    n.kind === 'member' ||
    n.kind === 'index' ||
    n.kind === 'methodCall';

  const printHost = (n: TemplateExprNode): string =>
    isSimpleHost(n) ? printTemplateExprNode(n) : `(${printTemplateExprNode(n)})`;

  switch (node.kind) {
    case 'number':
      return node.raw;
    case 'string':
      return printSafeTemplateString(node.value);
    case 'keyword':
      return node.value;
    case 'ident':
      return node.name;
    case 'array':
      return `[${node.items.map(printTemplateExprNode).join(', ')}]`;
    case 'object': {
      if (node.entries.length === 0) {
        return '{ }';
      }
      const parts = node.entries.map((entry) => {
        const keyText = entry.quoted ? printSafeTemplateString(entry.key) : entry.key;
        return `${keyText}: ${printTemplateExprNode(entry.value)}`;
      });
      return `{ ${parts.join(', ')} }`;
    }
    case 'unary':
      return `${node.op}${printHost(node.arg)}`;
    case 'binary':
      return `(${printTemplateExprNode(node.left)} ${node.op} ${printTemplateExprNode(node.right)})`;
    case 'conditional':
      return `(${printTemplateExprNode(node.test)} ? ${printTemplateExprNode(node.consequent)} : ${printTemplateExprNode(node.alternate)})`;
    case 'member':
      return `${printHost(node.object)}${node.safe ? '?.' : '.'}${node.property}`;
    case 'index':
      return `${printHost(node.object)}${node.safe ? '?.[' : '['}${printTemplateExprNode(node.key)}]`;
    case 'methodCall':
      return `${printHost(node.object)}${node.safe ? '?.' : '.'}${node.method}(${node.args.map(printTemplateExprNode).join(', ')})`;
    case 'pipe': {
      const left = node.value.kind === 'pipe' || isSimpleHost(node.value)
        ? printTemplateExprNode(node.value)
        : `(${printTemplateExprNode(node.value)})`;
      const argsOut = node.args.map((arg) => `:${printTemplateExprNode(arg)}`).join('');
      return `${left} | ${node.name}${argsOut}`;
    }
  }
}

/**
 * Executes `sanitizeAngularTemplateExpr` to strictly parse and reprint an Angular template expression through an AST allowlist.
 * @zh 执行 `sanitizeAngularTemplateExpr`，通过严格语法树白名单解析并重新打印 Angular 模板表达式。
 * @param rawExpr - rawExpr parameter (`string`) / 原始表达式字符串参数（`string`）
 * @returns Result of type `string | null` / 安全表达式字符串或拒绝时返回 `null`
 */
function sanitizeAngularTemplateExpr(rawExpr: string): string | null {
  const expr = decodeHtmlEntities(rawExpr).trim();
  if (!expr || expr.length > MAX_TEMPLATE_EXPR_LENGTH) {
    return null;
  }
  const tokens = tokenizeTemplateExpr(expr);
  if (!tokens) {
    return null;
  }
  const ast = new TemplateExprParser(tokens).parse();
  if (!ast) {
    return null;
  }
  return printTemplateExprNode(ast);
}

/**
 * Executes `splitTopLevelClauses` to split `;`-delimited structural/control-flow clauses while respecting quotes and brackets.
 * @zh 执行 `splitTopLevelClauses`，在跳过字符串与配对括号的前提下按分号拆分结构指令或控制流子句。
 * @param src - src parameter (`string`) / 源字符串参数（`string`）
 * @returns Result of type `string[]` / 拆分后的非空子句数组
 */
function splitTopLevelClauses(src: string): string[] {
  const parts: string[] = [];
  let quote = '';
  let depth = 0;
  let start = 0;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quote) {
      if (ch === '\\') {
        i++;
      } else if (ch === quote) {
        quote = '';
      }
    } else if (ch === '\'' || ch === '"') {
      quote = ch;
    } else if (ch === '(' || ch === '[' || ch === '{') {
      depth++;
    } else if (ch === ')' || ch === ']' || ch === '}') {
      depth = Math.max(0, depth - 1);
    } else if (ch === ';' && depth === 0) {
      const part = src.slice(start, i).trim();
      if (part) {
        parts.push(part);
      }
      start = i + 1;
    }
  }
  const tail = src.slice(start).trim();
  if (tail) {
    parts.push(tail);
  }
  return parts;
}

/**
 * Executes `sanitizeNgIfExpr` to strictly validate and reprint an `*ngIf` directive microsyntax expression.
 * @zh 执行 `sanitizeNgIfExpr`，严格校验并重新打印 `*ngIf` 微语法表达式。
 * @param raw - raw parameter (`string`) / 原始微语法参数（`string`）
 * @returns Result of type `string | null` / 净化后的 `*ngIf` 表达式或拒绝时返回 `null`
 */
function sanitizeNgIfExpr(raw: string): string | null {
  const clauses = splitTopLevelClauses(decodeHtmlEntities(raw).trim());
  if (clauses.length === 0 || clauses.length > 2) {
    return null;
  }
  const first = clauses[0];
  let condRaw = first;
  let alias: string | null = null;
  if (clauses.length === 2) {
    const aliasMatch = /^as\s+([A-Za-z_\p{L}][A-Za-z0-9_\p{L}\p{Nd}]*)$/u.exec(clauses[1]);
    if (!aliasMatch || !isSafeTemplateIdent(aliasMatch[1])) {
      return null;
    }
    alias = aliasMatch[1];
  } else {
    const inlineAlias = /^([\s\S]+?)\s+as\s+([A-Za-z_\p{L}][A-Za-z0-9_\p{L}\p{Nd}]*)$/u.exec(first);
    if (inlineAlias && isSafeTemplateIdent(inlineAlias[2])) {
      const maybeCond = sanitizeAngularTemplateExpr(inlineAlias[1]);
      if (maybeCond) {
        return `${maybeCond} as ${inlineAlias[2]}`;
      }
    }
  }
  const safeCond = sanitizeAngularTemplateExpr(condRaw);
  if (!safeCond) {
    return null;
  }
  return alias ? `${safeCond}; as ${alias}` : safeCond;
}

/**
 * Executes `sanitizeNgForExpr` to strictly validate and reprint an `*ngFor` directive microsyntax expression.
 * @zh 执行 `sanitizeNgForExpr`，严格校验并重新打印 `*ngFor` 微语法表达式。
 * @param raw - raw parameter (`string`) / 原始微语法参数（`string`）
 * @returns Result of type `string | null` / 净化后的 `*ngFor` 表达式或拒绝时返回 `null`
 */
function sanitizeNgForExpr(raw: string): string | null {
  const clauses = splitTopLevelClauses(decodeHtmlEntities(raw).trim());
  if (clauses.length === 0) {
    return null;
  }
  const headMatch = /^let\s+([A-Za-z_\p{L}][A-Za-z0-9_\p{L}\p{Nd}]*)\s+of\s+([\s\S]+)$/u.exec(clauses[0]);
  if (!headMatch || !isSafeTemplateIdent(headMatch[1])) {
    return null;
  }
  const safeIterable = sanitizeAngularTemplateExpr(headMatch[2]);
  if (!safeIterable) {
    return null;
  }
  const extraClauses: string[] = [];
  for (let idx = 1; idx < clauses.length; idx++) {
    const part = clauses[idx];
    const letMatch = /^let\s+([A-Za-z_\p{L}][A-Za-z0-9_\p{L}\p{Nd}]*)\s*=\s*([a-z]+)$/u.exec(part);
    if (letMatch && isSafeTemplateIdent(letMatch[1]) && NG_FOR_CONTEXT_VARS.has(letMatch[2])) {
      extraClauses.push(`let ${letMatch[1]} = ${letMatch[2]}`);
      continue;
    }
    const asMatch = /^([a-z]+)\s+as\s+([A-Za-z_\p{L}][A-Za-z0-9_\p{L}\p{Nd}]*)$/u.exec(part);
    if (asMatch && NG_FOR_CONTEXT_VARS.has(asMatch[1]) && isSafeTemplateIdent(asMatch[2])) {
      extraClauses.push(`${asMatch[1]} as ${asMatch[2]}`);
      continue;
    }
    return null;
  }
  return `let ${headMatch[1]} of ${safeIterable}${extraClauses.length ? `; ${extraClauses.join('; ')}` : ''}`;
}

/**
 * Executes `sanitizeIfBlockParams` to validate and reprint an `@if` or `@else if` control-flow header parameter list.
 * @zh 执行 `sanitizeIfBlockParams`，校验并重新打印 `@if` 或 `@else if` 控制流块头部参数。
 * @param raw - raw parameter (`string`) / 原始参数字符串（`string`）
 * @returns Result of type `string | null` / 净化后的参数字符串或拒绝时返回 `null`
 */
function sanitizeIfBlockParams(raw: string): string | null {
  const clauses = splitTopLevelClauses(decodeHtmlEntities(raw).trim());
  if (clauses.length === 0 || clauses.length > 2) {
    return null;
  }
  const safeCond = sanitizeAngularTemplateExpr(clauses[0]);
  if (!safeCond) {
    return null;
  }
  if (clauses.length === 2) {
    const aliasMatch = /^as\s+([A-Za-z_\p{L}][A-Za-z0-9_\p{L}\p{Nd}]*)$/u.exec(clauses[1]);
    if (!aliasMatch || !isSafeTemplateIdent(aliasMatch[1])) {
      return null;
    }
    return `${safeCond}; as ${aliasMatch[1]}`;
  }
  return safeCond;
}

/**
 * Executes `sanitizeForBlockParams` to validate and reprint an `@for` control-flow header parameter list.
 * @zh 执行 `sanitizeForBlockParams`，校验并重新打印 `@for` 控制流块头部参数。
 * @param raw - raw parameter (`string`) / 原始参数字符串（`string`）
 * @returns Result of type `string | null` / 净化后的 `@for` 参数字符串或拒绝时返回 `null`
 */
function sanitizeForBlockParams(raw: string): string | null {
  const clauses = splitTopLevelClauses(decodeHtmlEntities(raw).trim());
  if (clauses.length === 0) {
    return null;
  }
  const headMatch = /^([A-Za-z_\p{L}][A-Za-z0-9_\p{L}\p{Nd}]*)\s+of\s+([\s\S]+)$/u.exec(clauses[0]);
  if (!headMatch || !isSafeTemplateIdent(headMatch[1])) {
    return null;
  }
  const safeIterable = sanitizeAngularTemplateExpr(headMatch[2]);
  if (!safeIterable) {
    return null;
  }
  let trackExpr: string | null = null;
  const letDecls: string[] = [];
  for (let idx = 1; idx < clauses.length; idx++) {
    const part = clauses[idx];
    const trackMatch = /^track\s+([\s\S]+)$/.exec(part);
    if (trackMatch) {
      const safeTrack = sanitizeAngularTemplateExpr(trackMatch[1]);
      if (!safeTrack) {
        return null;
      }
      trackExpr = safeTrack;
      continue;
    }
    if (/^let\s+/.test(part)) {
      const entries = part.replace(/^let\s+/, '').split(',');
      for (const entry of entries) {
        const declMatch = /^\s*([A-Za-z_\p{L}][A-Za-z0-9_\p{L}\p{Nd}]*)\s*=\s*(\$[a-z]+)\s*$/u.exec(entry);
        if (!declMatch || !isSafeTemplateIdent(declMatch[1]) || !FOR_BLOCK_CONTEXT_VARS.has(declMatch[2])) {
          return null;
        }
        letDecls.push(`${declMatch[1]} = ${declMatch[2]}`);
      }
      continue;
    }
    return null;
  }
  if (!trackExpr) {
    return null;
  }
  return `${headMatch[1]} of ${safeIterable}; track ${trackExpr}${letDecls.length ? `; let ${letDecls.join(', ')}` : ''}`;
}

/**
 * Executes `readControlFlowBlock` to parse an allowlisted Angular control-flow block header (`@if`, `@else if`, `@else`, `@for`, `@empty`, `@switch`, `@case`, `@default`) up to its opening `{`.
 * @zh 执行 `readControlFlowBlock`，仅解析白名单允许的 Angular 控制流块头部直至起始 `{`，其余 `@let`/`@defer` 等一律返回 `null` 由调用方转义为 `&#64;`。
 * @param src - src parameter (`string`) / 模板源字符串（`string`）
 * @param start - start parameter (`number`) / 当前 `@` 起始下标（`number`）
 * @returns Result of type `{ out: string; next: number } | null` / 控制流头部输出及下一扫描下标，不匹配时返回 `null`
 */
function readControlFlowBlock(src: string, start: number): { out: string; next: number } | null {
  const m = CONTROL_FLOW_HEADER_RE.exec(src.slice(start, start + 32));
  if (!m) {
    return null;
  }
  const name = m[1].replace(/\s+/, ' ');
  let i = start + m[0].length;
  while (i < src.length && /\s/.test(src[i])) {
    i++;
  }
  const needsParams = name !== 'else' && name !== 'empty' && name !== 'default';
  let rawParams: string | null = null;
  if (src[i] === '(') {
    const closeParen = findMatchingDelimiter(src, i, '(', ')');
    if (closeParen === -1) {
      return null;
    }
    rawParams = src.slice(i + 1, closeParen);
    i = closeParen + 1;
    while (i < src.length && /\s/.test(src[i])) {
      i++;
    }
  }
  if (src[i] !== '{' || src[i + 1] === '{' || needsParams !== (rawParams !== null)) {
    return null;
  }
  if (rawParams === null) {
    return { out: `@${name} {`, next: i + 1 };
  }
  let safeParams: string | null = null;
  if (name === 'for') {
    safeParams = sanitizeForBlockParams(rawParams);
    return { out: `@for (${safeParams ?? '_item of []; track $index'}) {`, next: i + 1 };
  }
  if (name === 'if' || name === 'else if') {
    safeParams = sanitizeIfBlockParams(rawParams);
    return { out: `@${name} (${safeParams ?? 'false'}) {`, next: i + 1 };
  }
  if (name === 'switch') {
    safeParams = sanitizeAngularTemplateExpr(rawParams);
    return { out: `@switch (${safeParams ?? 'false'}) {`, next: i + 1 };
  }
  safeParams = sanitizeAngularTemplateExpr(rawParams);
  return { out: `@case (${safeParams ?? '\'__dui_blocked__\''}) {`, next: i + 1 };
}

/**
 * Executes `sanitizeAttributeValue` to validate `{{ ... }}` interpolations and escape every unrecognized syntax character or entity inside an HTML attribute value.
 * @zh 执行 `sanitizeAttributeValue`，校验 HTML 属性值内的 `{{ ... }}` 插值表达式并转义所有未识别的模板语法字符与实体，防止重拼注入。
 * @param text - text parameter (`string`) / 属性值原始文本参数（`string`）
 * @returns Result of type `{ out: string; plain: string }` / 净化后的属性值与解码后的静态文本
 */
function sanitizeAttributeValue(text: string): { out: string; plain: string } {
  let out = '';
  let plain = '';
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === '{' && text[i + 1] === '{') {
      const closeIdx = findMatchingDelimiter(text, i, '{', '}');
      if (closeIdx !== -1 && text[closeIdx - 1] === '}') {
        const inner = text.slice(i + 2, closeIdx - 1);
        const safeExpr = sanitizeAngularTemplateExpr(inner);
        if (safeExpr !== null) {
          out += `{{ ${safeExpr} }}`;
        }
        i = closeIdx + 1;
        continue;
      }
    }
    if (ch === '&') {
      const entity = readTemplateEntity(text, i, true);
      out += entity.out;
      plain += entity.plain;
      i += entity.length;
      continue;
    }
    out += escapeLiteralTemplateChar(ch, true);
    plain += ch;
    i++;
  }
  return { out, plain };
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
    let attrVal = '';
    if (i < n && attrSlice[i] === '=') {
      hasValue = true;
      i++;
      while (i < n && /\s/.test(attrSlice[i])) {
        i++;
      }
      if (i < n && (attrSlice[i] === '"' || attrSlice[i] === '\'')) {
        const quote = attrSlice[i++];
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
    // Block DOM on* handlers, Angular (event)/on-event/[(twoWay)]/bindon-twoWay, template refs #ref/ref-*, @triggers, and srcdoc
    if (
      lower.startsWith('on') ||
      lower.startsWith('(') ||
      lower.startsWith('[(') ||
      lower.startsWith('bindon-') ||
      lower.startsWith('#') ||
      lower.startsWith('ref-') ||
      lower.startsWith('@') ||
      lower === 'srcdoc'
    ) {
      continue;
    }

    // Angular property binding: [prop] or bind-prop
    const isBracketBinding = /^\[[A-Za-z][A-Za-z0-9._-]*\]$/.test(attrName);
    const isBindPrefix = /^bind-[A-Za-z][A-Za-z0-9._-]*$/i.test(attrName);
    if (isBracketBinding || isBindPrefix) {
      const target = isBracketBinding ? lower.slice(1, -1) : lower.slice(5);
      if (
        FORBIDDEN_BINDING_TARGETS.has(target) ||
        target.startsWith('attr.on') ||
        target.includes('innerhtml') ||
        target.includes('outerhtml')
      ) {
        continue;
      }
      if (!hasValue) {
        continue;
      }
      const safeExpr = sanitizeAngularTemplateExpr(attrVal);
      if (safeExpr === null) {
        continue;
      }
      safeAttrs.push(`${attrName}="${safeExpr}"`);
      continue;
    }

    // Angular structural directive: *ngIf, *ngFor, *ngSwitchCase, *ngSwitchDefault
    if (/^\*[A-Za-z][A-Za-z0-9_-]*$/.test(attrName)) {
      if (lower === '*ngif') {
        const safeIf = hasValue ? sanitizeNgIfExpr(attrVal) : null;
        safeAttrs.push(`${attrName}="${safeIf ?? 'false'}"`);
        continue;
      }
      if (lower === '*ngfor') {
        const safeFor = hasValue ? sanitizeNgForExpr(attrVal) : null;
        safeAttrs.push(`${attrName}="${safeFor ?? 'let _item of []'}"`);
        continue;
      }
      if (lower === '*ngswitchcase') {
        const safeCase = hasValue ? sanitizeAngularTemplateExpr(attrVal) : null;
        safeAttrs.push(`${attrName}="${safeCase ?? '\'__dui_blocked__\''}"`);
        continue;
      }
      if (lower === '*ngswitchdefault') {
        safeAttrs.push(attrName);
        continue;
      }
      if (hasValue) {
        const safeExpr = sanitizeAngularTemplateExpr(attrVal);
        if (safeExpr === null) {
          continue;
        }
        safeAttrs.push(`${attrName}="${safeExpr}"`);
      } else {
        safeAttrs.push(attrName);
      }
      continue;
    }

    // Standard static HTML attribute names only
    if (!/^[A-Za-z][A-Za-z0-9:_-]*$/.test(attrName)) {
      continue;
    }

    // URL attributes
    if (URL_ATTR_NAMES.has(lower)) {
      if (hasValue) {
        const { out, plain } = sanitizeAttributeValue(attrVal);
        if (isUnsafeUrlValue(plain)) {
          continue;
        }
        safeAttrs.push(`${attrName}="${out}"`);
      }
      continue;
    }

    // Inline style attribute
    if (lower === 'style') {
      if (hasValue) {
        const { out, plain } = sanitizeAttributeValue(attrVal);
        if (UNSAFE_STYLE_RE.test(plain) || /[{}<>@]/.test(plain)) {
          continue;
        }
        safeAttrs.push(`${attrName}="${out}"`);
      }
      continue;
    }

    // Standard static HTML attribute
    if (hasValue) {
      const { out } = sanitizeAttributeValue(attrVal);
      safeAttrs.push(`${attrName}="${out}"`);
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
  const src = raw;
  let out = '';
  let i = 0;
  const n = src.length;
  /** Open control-flow block brace counters; value tracks nested literal `{` count inside each block */
  const blocks: number[] = [];

  while (i < n) {
    const ch = src[i];

    // Angular interpolation {{ ... }}
    if (ch === '{' && src[i + 1] === '{') {
      const closeIdx = findMatchingDelimiter(src, i, '{', '}');
      if (closeIdx !== -1 && src[closeIdx - 1] === '}') {
        const inner = src.slice(i + 2, closeIdx - 1);
        const safeExpr = sanitizeAngularTemplateExpr(inner);
        if (safeExpr !== null) {
          out += `{{ ${safeExpr} }}`;
        }
        i = closeIdx + 1;
        continue;
      }
    }

    // Allowlisted Angular control-flow block headers (@if, @else if, @else, @for, @empty, @switch, @case, @default)
    if (ch === '@') {
      const block = readControlFlowBlock(src, i);
      if (block) {
        out += block.out;
        i = block.next;
        blocks.push(0);
        continue;
      }
    }

    // Track closing `}` of open control-flow blocks; escape all other standalone `{` / `}`
    if (blocks.length > 0 && ch === '{') {
      blocks[blocks.length - 1]++;
    } else if (blocks.length > 0 && ch === '}') {
      if (blocks[blocks.length - 1] === 0) {
        blocks.pop();
        out += '}';
        i++;
        continue;
      }
      blocks[blocks.length - 1]--;
    }

    // HTML comments and tags
    if (ch === '<') {
      // Strip HTML comments in-stream (never pre-pass) so comments cannot bridge split tokens
      if (src.startsWith('<!--', i)) {
        const endComment = src.indexOf('-->', i + 4);
        i = endComment === -1 ? n : endComment + 3;
        continue;
      }

      // Closing tag </tag>
      const closeMatch = /^<\/([A-Za-z][A-Za-z0-9:-]*)\s*>/.exec(src.slice(i));
      if (closeMatch) {
        const tagLower = closeMatch[1].toLowerCase();
        if (!DROP_CONTENT_TAGS.has(tagLower)) {
          out += `</${closeMatch[1]}>`;
        }
        i += closeMatch[0].length;
        continue;
      }

      // Opening tag <tag ...>
      const openNameMatch = /^<([A-Za-z][A-Za-z0-9:-]*)(?=[\s/>]|$)/.exec(src.slice(i));
      if (openNameMatch) {
        const tagName = openNameMatch[1];
        const tagLower = tagName.toLowerCase();
        const attrStart = i + openNameMatch[0].length;
        let j = attrStart;
        let quote = '';
        while (j < n) {
          const c = src[j];
          if (quote) {
            if (c === quote) {
              quote = '';
            }
          } else if ((c === '"' || c === '\'') && /=\s*$/.test(src.slice(attrStart, j))) {
            quote = c;
          } else if (c === '>') {
            break;
          }
          j++;
        }
        if (j >= n) {
          out += '&lt;';
          i++;
          continue;
        }

        const rawInside = src.slice(attrStart, j);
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

    // HTML entities: neutralize syntax entities and escape standalone `&`
    if (ch === '&') {
      const entity = readTemplateEntity(src, i, false);
      out += entity.out;
      i += entity.length;
      continue;
    }

    // Escape every unrecognized `<`, `>`, `@`, `{`, `}`, `&` so dropped tags/entities can never recombine
    out += escapeLiteralTemplateChar(ch, false);
    i++;
  }

  if (blocks.length > 0) {
    out += '}'.repeat(blocks.length);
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

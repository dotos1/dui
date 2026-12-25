/**
 * @fileoverview Module `src/common/icon/icon.component.ts` providing icon component definitions and implementation.
 * @zh 模块文件 `src/common/icon/icon.component.ts`，提供图标组件相关的定义与实现。
 */



import {
  ChangeDetectorRef,
  Component,
  HostBinding,
  Input,
  OnDestroy,
  Optional,
  ViewEncapsulation, ChangeDetectionStrategy
} from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ThemePalette } from '@angular/material/core';
import { MatIconRegistry } from '@angular/material/icon';
import { DomSanitizer } from '@angular/platform-browser';
import { parseSanitizedSvg } from '@dotos1/dui/base';
import { Observable, Subscription, map, shareReplay, tap } from 'rxjs';
import { FontLoaderService } from './font-loader.service';

/**
 * Isolated `MatIconRegistry` namespace for dynamic SVG URLs registered via `<dui-icon>`,
 * preventing external icon values from overwriting global default-namespace icons.
 * @zh `<dui-icon>` 动态注册 SVG 图标使用的隔离命名空间，防止覆盖全局默认命名空间中的同名图标。
 */
const DUI_SVG_NAMESPACE = 'dui-svg';

/**
 * Matches the pathname of a static `.svg` shipped under an `assets/` directory.
 * @zh 匹配随前端发布的 `assets/` 目录下静态 `.svg` 的路径（文件名可含空格、中文等，如井符号「34 OIL-COMPLETED.svg」）。
 */
const STATIC_SVG_PATH_RE = /^\/(?:[^/]+\/)*assets\/(?:[^/]+\/)*[^/]+\.svg$/i;

/**
 * Per-registry cache of fetched-and-sanitized icons, so a list full of the same custom icon issues one request.
 * @zh 按图标注册表缓存「拉取并净化」的图标，同一个自定义图标在列表里出现多次时只请求一次。
 */
const FETCHED_ICONS = new WeakMap<MatIconRegistry, Map<string, Observable<string>>>();

/**
 * Result of validating a dynamic SVG icon URL.
 * @zh 动态 SVG 图标 URL 校验结果。
 */
interface ValidatedSvgUrl {
  kind: 'asset' | 'fetch';
  url: string;
}

/**
 * Computes a short deterministic hex hash of a string for collision-free icon registration keys.
 * @zh 计算字符串的确定性短十六进制哈希，用于避免不同 URL 复用同一图标名时发生覆盖。
 */
function hashUrlKey(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * Validates an SVG URL. Same-origin static assets are registered directly; any other same-origin URL
 * (custom icon library, uploaded files) is fetched and DOM-sanitized first. Protocol-relative and cross-origin
 * URLs, non-http schemes, control characters, backslashes, and path traversal are rejected.
 * @zh 校验 SVG 图标地址：同源静态资源直接注册；其余同源地址（自定义图标库、上传的文件）先拉取并净化再用；
 * 协议相对地址、跨域地址、非 http 协议、控制字符、反斜杠和路径穿越一律拒绝。
 */
function validateSvgIconUrl(rawUrl: string): ValidatedSvgUrl | null {
  if (typeof rawUrl !== 'string') {
    return null;
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return null;
  }
  for (let i = 0; i < trimmed.length; i++) {
    const code = trimmed.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) {
      return null;
    }
  }
  if (trimmed.startsWith('//') || trimmed.includes('\\')) {
    return null;
  }
  if (/(^|\/)(\.|%2e){2}(\/|$|\?|#)/i.test(trimmed) || /%2f|%5c/i.test(trimmed)) {
    return null;
  }

  const currentOrigin = (typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null')
    ? window.location.origin
    : 'http://localhost';

  const schemeMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(trimmed);
  let parsed: URL;
  try {
    if (schemeMatch) {
      const scheme = schemeMatch[1].toLowerCase();
      if (scheme !== 'http' && scheme !== 'https') {
        return null;
      }
      parsed = new URL(trimmed);
    } else {
      parsed = new URL(trimmed, `${currentOrigin}/`);
    }
  } catch {
    return null;
  }

  if (parsed.origin !== currentOrigin) {
    return null;
  }

  // 现有配置里有 `/assets/svgicon//color/…` 这种多写一个斜杠的地址，按合并后的路径判断
  const pathname = parsed.pathname.replace(/\/{2,}/g, '/');
  const isAsset = STATIC_SVG_PATH_RE.test(pathname) && !parsed.search && !parsed.hash;
  return { kind: isAsset ? 'asset' : 'fetch', url: trimmed };
}

/**
 * Material ligature names that carry a horizontal direction and are mirrored in RTL documents.
 * @zh 有水平方向含义的 Material 图标名：文档为从右到左时水平翻转（LTR 下不生效）。
 */
const RTL_MIRROR_ICON_NAMES: ReadonlySet<string> = new Set<string>([
  'arrow_back', 'arrow_forward', 'arrow_back_ios', 'arrow_back_ios_new', 'arrow_forward_ios',
  'chevron_left', 'chevron_right', 'navigate_before', 'navigate_next',
  'first_page', 'last_page', 'keyboard_arrow_left', 'keyboard_arrow_right',
  'arrow_left', 'arrow_right', 'keyboard_double_arrow_left', 'keyboard_double_arrow_right'
]);


/**
 * Renders an icon from any of several sources based on a single prefixed `value` string:
 * Material font icons (`FONT:name`), SVG icons (`SVG:name:url`), raw font classes (`font:class`),
 * or a custom web-font glyph loaded on demand (`EXTRA:family:codepoint:url`).
 * @zh 根据带前缀的 `value` 字符串，从多种来源渲染图标：Material 字体图标（`FONT:name`）、
 * SVG 图标（`SVG:name:url`）、原始字体类名（`font:class`），或按需加载的自定义 Web 字体字形（`EXTRA:family:codepoint:url`）。
 */
@Component({
  selector: 'dui-icon',
  templateUrl: './icon.component.html',
  styleUrls: ['./icon.component.scss'],
  encapsulation: ViewEncapsulation.None,
  host: {
    hostID: 'dui-icon' + Math.random().toString(36).substring(2, 15)
  },
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Default
})
export class IconComponent implements OnDestroy {
  /**
   * Property `_value` (`string`) storing value (default: `''`).
   * @zh 属性 `_value`（类型：`string`），用于存储或配置值（默认值：`''`）。
   */
  private _value = '';
  /**
   * The resolved icon source kind: `'FONT'`, `'SVG'`, `'font'`, or `'EXTRA'`, derived from `value`'s prefix.
   * @zh 解析出的图标来源类型：`'FONT'`、`'SVG'`、`'font'` 或 `'EXTRA'`，由 `value` 的前缀决定。
   */
  public iconType = 'FONT';

  /**
   * Material theme color applied to the icon.
   * @zh 应用到图标上的 Material 主题色。
   */
  @Input()
  color: ThemePalette|string;

  /**
   * @zh 内部使用，根据图标类型绑定宿主 CSS 类名（`dui-icon` 或 `dui-font-icon`）。
   * @zh 内部使用，根据图标类型绑定宿主 CSS 类名（`dui-icon` 或 `dui-font-icon`）。
   */
  @HostBinding('class')
  get hostClasses() {
    if( this.iconType != "font"){
      return 'dui-icon'
    }else{
      return 'dui-font-icon';
    }
  }

  /**
   * Whether the icon is rendered in a disabled (dimmed) state.
   * @zh 图标是否以禁用（变暗）状态渲染。
   */
  @Input()
  set disabled(v: boolean) {
    this._disable = v;
    this._changeDetectorRef.detectChanges();
  }
  /**
   * Whether the icon is rendered in a disabled (dimmed) state.
   * @zh 图标是否以禁用（变暗）状态渲染。
   */
  get disabled(): boolean {
    return this._disable;
  }
  /**
   * Property `_disable` (`boolean`) storing disable (default: `false`).
   * @zh 属性 `_disable`（类型：`boolean`），用于存储或配置禁用（默认值：`false`）。
   */
  _disable:boolean=false;

  // 不要再加名叫 `style` 的 @Input(b8c5e5c 复核)。Angular 会把宿主上的静态
  // style="..." 和 [style] 绑定合并后送进同名输入,于是 _style 变成字符串,
  // 模板里的 [ngStyle]="_style" 抛 NG0901;dui/duix/aioffice 里带 style 的
  // <dui-icon> 有 20 处。对象样式只走 iconStyle。
  /**
   * Inline style object applied to the rendered `mat-icon` element.
   * @zh 应用到渲染出的 `mat-icon` 元素上的内联样式对象。
   */
  @Input()
  set iconStyle(v) {
    this._style = v;
    this._changeDetectorRef.detectChanges();
  }
  /**
   * Inline style object applied to the rendered `mat-icon` element.
   * @zh 应用到渲染出的 `mat-icon` 元素上的内联样式对象。
   */
  get iconStyle() {
    return this._style;
  }
  /**
   * The font-set prefix parsed from `value` (for `iconType === 'font'`).
   * @zh 从 `value` 中解析出的字体集前缀（当 `iconType === 'font'` 时使用）。
   */
  get fontSet() {
    if (!this._value) {
      return '';
    }
    const vals = this._value.split('_');
    return vals[0];
  }
  /**
   * Property `_style` (`any`) storing style.
   * @zh 属性 `_style`（类型：`any`），用于存储或配置样式。
   */
  _style;

  /**
   * Whether the icon is a directional Material ligature that should be mirrored in RTL
   * (adds `mat-icon-rtl-mirror`, which only applies under `[dir="rtl"]`; opt out with
   * the `dui-icon-no-rtl-mirror` class on the icon or any ancestor).
   * @zh 是否为有方向含义、RTL 下需水平翻转的 Material 图标（加 `mat-icon-rtl-mirror`，只在 `[dir="rtl"]` 下生效；
   * 在图标或任一祖先元素上加 `dui-icon-no-rtl-mirror` 类可关闭）。
   * @returns Result of type `boolean` / 类型为 `boolean` 的返回值
   */
  get rtlMirror(): boolean {
    return this.iconType === 'FONT' && RTL_MIRROR_ICON_NAMES.has(this._value);
  }

  /**
   * The resolved icon name/id/glyph used for rendering (with source prefix stripped).
   * @zh 用于渲染的、已去除来源前缀的图标名称/ID/字形。
   */
  get value(): string {
    return this._value;
  }

  /**
   * Property `fontStyle` (`any`) storing font style.
   * @zh 内部使用，`EXTRA` 类型图标的自定义字体样式（`font-family`）。
   * @zh 内部使用，`EXTRA` 类型图标的自定义字体样式（`font-family`）。
   */
  public fontStyle;

  /**
   * Monotonic sequence number used to ignore stale asynchronous font/SVG load completions.
   * @zh 单调递增请求序号，用于丢弃过期的异步字体/SVG 加载回调。
   */
  private _asyncRequestSeq = 0;

  /**
   * Tracks whether this component instance has been destroyed.
   * @zh 标记当前组件实例是否已销毁。
   */
  private _destroyed = false;

  /**
   * Active HTTP subscription when fetching and sanitizing a custom API SVG icon.
   * @zh 加载并净化受控自定义接口 SVG 图标时的活跃 HTTP 订阅。
   */
  private _svgSub?: Subscription;

  /**
   * The icon source, encoded as a prefixed string: `FONT:name`, `SVG:name:url`,
   * `font:class`, or `EXTRA:family:codepoint:url`.
   * @zh 图标来源，编码为带前缀的字符串：`FONT:name`、`SVG:name:url`、`font:class` 或 `EXTRA:family:codepoint:url`。
   */
  @Input()
  set value(value: string) {
    this._asyncRequestSeq++;
    const requestSeq = this._asyncRequestSeq;
    this._svgSub?.unsubscribe();
    this._svgSub = undefined;

    if (!value || typeof value !== 'string' || !value.trim()) {
      this.resetIconState();
      return;
    }

    if (value.startsWith('SVG:')) {
      this.applySvgIconValue(value, requestSeq);
    } else if (value.startsWith('FONT:')) {
      this.iconType = 'FONT';
      this._value = value.slice('FONT:'.length);
      this.fontStyle = undefined;
    } else if (value.startsWith('font:')) {
      this.iconType = 'font';
      this._value = value.slice('font:'.length);
      this.fontStyle = undefined;
    } else if (value.startsWith('EXTRA:')) {
      const rest = value.slice('EXTRA:'.length);
      const firstColon = rest.indexOf(':');
      const secondColon = firstColon === -1 ? -1 : rest.indexOf(':', firstColon + 1);
      if (firstColon === -1 || secondColon === -1) {
        this.resetIconState();
        return;
      }
      const family = rest.slice(0, firstColon).trim();
      const codeHex = rest.slice(firstColon + 1, secondColon).trim();
      const fontUrl = rest.slice(secondColon + 1).trim();
      const codePoint = parseInt(codeHex, 16);
      if (!family || !fontUrl || Number.isNaN(codePoint)) {
        this.resetIconState();
        return;
      }
      this.iconType = 'EXTRA';
      this._value = '';
      this.fontStyle = undefined;
      this.fontLoaderService.loadFonts(family, fontUrl, 700).then(() => {
        if (this._destroyed || requestSeq !== this._asyncRequestSeq) {
          return;
        }
        this._value = String.fromCharCode(codePoint);
        this.fontStyle = { 'font-family': family };
        this._changeDetectorRef.detectChanges();
      }).catch(() => {
        // Font failed to load; leave icon cleanly empty without unhandled rejection
      });
    } else {
      this.iconType = 'FONT';
      this._value = value;
      this.fontStyle = undefined;
    }
  }

  /**
   * Resets internal icon rendering state to an empty default.
   * @zh 将内部图标渲染状态重置为空默认值。
   */
  private resetIconState(): void {
    this.iconType = 'FONT';
    this._value = '';
    this.fontStyle = undefined;
  }

  /**
   * Parses and validates an `SVG:` icon string, registering safe URLs in an isolated namespace
   * and sanitizing dynamic custom API SVGs before literal registration.
   * @zh 解析并校验 `SVG:` 图标字符串，在隔离命名空间中注册合法静态 SVG，并对受控接口 SVG 执行 DOM 净化。
   */
  private applySvgIconValue(rawValue: string, requestSeq: number): void {
    const rest = rawValue.slice('SVG:'.length);
    const colonIdx = rest.indexOf(':');
    const name = (colonIdx === -1 ? rest : rest.slice(0, colonIdx)).trim();
    const rawUrl = colonIdx === -1 ? '' : rest.slice(colonIdx + 1).trim();

    // 名称只用作注册表的键，不进 DOM；图标库里的名称多为中文，不限制字符
    if (!name) {
      this.resetIconState();
      return;
    }

    if (colonIdx === -1) {
      this.iconType = 'SVG';
      this._value = name;
      this.fontStyle = undefined;
      return;
    }

    const validated = validateSvgIconUrl(rawUrl);
    if (!validated) {
      this.resetIconState();
      return;
    }

    const scopedName = `${name}__${hashUrlKey(validated.url)}`;
    this.fontStyle = undefined;

    if (validated.kind === 'asset') {
      const trustedUrl = this.domSanitizer.bypassSecurityTrustResourceUrl(validated.url);
      this.matIconRegistry.addSvgIconInNamespace(DUI_SVG_NAMESPACE, scopedName, trustedUrl);
      this.iconType = 'SVG';
      this._value = `${DUI_SVG_NAMESPACE}:${scopedName}`;
      return;
    }

    // 不是随前端发布的静态文件：拉取内容，净化后按 literal 注册
    if (!this.http) {
      this.resetIconState();
      return;
    }
    this.iconType = 'FONT';
    this._value = '';
    this._svgSub = this.loadSanitizedIcon(scopedName, validated.url).subscribe({
      next: (iconName: string) => {
        if (this._destroyed || requestSeq !== this._asyncRequestSeq) {
          return;
        }
        this.iconType = 'SVG';
        this._value = iconName;
        this._changeDetectorRef.detectChanges();
      },
      error: () => {
        if (!this._destroyed && requestSeq === this._asyncRequestSeq) {
          this.resetIconState();
        }
      }
    });
  }

  /**
   * Fetches an SVG once per registry, sanitizes it, registers it as a literal, and emits its registered name.
   * @zh 每个注册表对同一图标只拉取一次：净化后按 literal 注册，并发出注册名；失败不缓存，下次可重试。
   */
  private loadSanitizedIcon(scopedName: string, url: string): Observable<string> {
    let cache = FETCHED_ICONS.get(this.matIconRegistry);
    if (!cache) {
      cache = new Map<string, Observable<string>>();
      FETCHED_ICONS.set(this.matIconRegistry, cache);
    }
    const cached = cache.get(scopedName);
    if (cached) {
      return cached;
    }
    const icons = cache;
    const request = this.http.get(url, { responseType: 'text' }).pipe(
      map((rawSvg: string) => {
        const sanitized = parseSanitizedSvg(rawSvg);
        if (!sanitized) {
          throw new Error(`Invalid SVG icon: ${url}`);
        }
        const trustedHtml = this.domSanitizer.bypassSecurityTrustHtml(sanitized.outerHTML);
        this.matIconRegistry.addSvgIconLiteralInNamespace(DUI_SVG_NAMESPACE, scopedName, trustedHtml);
        return `${DUI_SVG_NAMESPACE}:${scopedName}`;
      }),
      tap({ error: () => icons.delete(scopedName) }),
      shareReplay(1),
    );
    cache.set(scopedName, request);
    return request;
  }

  /**
   * Angular lifecycle hook invoked when the component is destroyed.
   * @zh Angular 生命周期钩子：组件销毁时取消未完成的异步图标加载。
   */
  ngOnDestroy(): void {
    this._destroyed = true;
    this._asyncRequestSeq++;
    this._svgSub?.unsubscribe();
    this._svgSub = undefined;
  }

  /**
   * Creates an instance of `IconComponent` and initializes its dependencies and internal state.
   * @zh 创建 `IconComponent` 实例，并初始化其依赖项与内部状态。
   * @param _changeDetectorRef - Injected or initial change detector ref (`ChangeDetectorRef`) / 注入或传入的变更检测器引用（`ChangeDetectorRef`）
   * @param matIconRegistry - Injected or initial mat icon registry (`MatIconRegistry`) / 注入或传入的Material图标Registry（`MatIconRegistry`）
   * @param fontLoaderService - Injected or initial font loader service (`FontLoaderService`) / 注入或传入的字体加载器服务（`FontLoaderService`）
   * @param domSanitizer - Injected or initial dom sanitizer (`DomSanitizer`) / 注入或传入的DOM节点安全清理器（`DomSanitizer`）
   * @param http - Optional HTTP client (`HttpClient`) for fetching and sanitizing custom API SVG icons / 可选的 HTTP 客户端（`HttpClient`），用于拉取并净化受控接口 SVG 图标
   */
  constructor(
    public _changeDetectorRef: ChangeDetectorRef,
    private matIconRegistry: MatIconRegistry,
    protected fontLoaderService: FontLoaderService,
    private domSanitizer: DomSanitizer,
    @Optional() private http?: HttpClient) {
  }
}

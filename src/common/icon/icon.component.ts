/**
 * @fileoverview Module `src/common/icon/icon.component.ts` providing icon component definitions and implementation.
 * @zh 模块文件 `src/common/icon/icon.component.ts`，提供图标组件相关的定义与实现。
 */



import {
  ChangeDetectorRef,
  Component,
  HostBinding,
  Input,
  ViewEncapsulation, ChangeDetectionStrategy
} from '@angular/core';
import { ThemePalette } from '@angular/material/core';
import { MatIconRegistry } from '@angular/material/icon';
import { DomSanitizer } from '@angular/platform-browser';
import { FontLoaderService } from './font-loader.service';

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
export class IconComponent {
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
    let vals = this._value.split("_");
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
   * The icon source, encoded as a prefixed string: `FONT:name`, `SVG:name:url`,
   * `font:class`, or `EXTRA:family:codepoint:url`.
   * @zh 图标来源，编码为带前缀的字符串：`FONT:name`、`SVG:name:url`、`font:class` 或 `EXTRA:family:codepoint:url`。
   */
  @Input()
  set value(value: string) {

    if (value && value.startsWith("SVG")) {
      this.iconType = "SVG";
      let vals = value.split(":");
      this._value = vals[1];
      if(vals[2]){
        this.matIconRegistry.addSvgIcon(
          vals[1],
          this.domSanitizer.bypassSecurityTrustResourceUrl(vals[2])
        );
      }
    } else if (value && value.startsWith("FONT")) {
      this.iconType = "FONT";
      let vals = value.split(":");
      this._value = vals[1];
    }else if (value && value.startsWith("font")) {
      this.iconType = "font";
      let vals = value.split(":");
      this._value = vals[1];
    } else if (value && value.startsWith("EXTRA")) {
      this.iconType = "EXTRA";
      let vals = value.split(":");
       this.fontLoaderService.loadFonts(vals[1],vals[3],700).then(()=>{
          this._value =String.fromCharCode(parseInt(vals[2],16));
          this.fontStyle={'font-family':vals[1]};
          this._changeDetectorRef.detectChanges();
      });
    } else if (value) {
      this.iconType = "FONT";
      this._value = value;
    }
  }
  /**
   * Creates an instance of `IconComponent` and initializes its dependencies and internal state.
   * @zh 创建 `IconComponent` 实例，并初始化其依赖项与内部状态。
   * @param _changeDetectorRef - Injected or initial change detector ref (`ChangeDetectorRef`) / 注入或传入的变更检测器引用（`ChangeDetectorRef`）
   * @param matIconRegistry - Injected or initial mat icon registry (`MatIconRegistry`) / 注入或传入的Material图标Registry（`MatIconRegistry`）
   * @param fontLoaderService - Injected or initial font loader service (`FontLoaderService`) / 注入或传入的字体加载器服务（`FontLoaderService`）
   * @param domSanitizer - Injected or initial dom sanitizer (`DomSanitizer`) / 注入或传入的DOM节点安全清理器（`DomSanitizer`）
   */
  constructor(
    public _changeDetectorRef: ChangeDetectorRef,
    private matIconRegistry: MatIconRegistry,
    protected fontLoaderService:FontLoaderService,
    private domSanitizer: DomSanitizer) {
  }
}

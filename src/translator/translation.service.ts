/**
 * @fileoverview Module `src/translator/translation.service.ts` providing translation service definitions and implementation.
 * @zh 模块文件 `src/translator/translation.service.ts`，提供翻译文本服务相关的定义与实现。
 */


import { Inject, Injectable, InjectionToken, Optional } from '@angular/core';
import { getLocaleDirection } from '@angular/common';
import { Observable } from 'rxjs';
import { take } from 'rxjs/operators';
import { CookieStorage } from '@dotos1/dui/core/cookie';
import { TranslateService } from './translate.service';
import { TranslateLoaderService } from './translate-loader.service';
/** RTL 语言前缀表(locale 数据未注册时的回退)。 */
const RTL_LANG_PREFIXES = new Set(['ar', 'he', 'iw', 'fa', 'ur', 'ps', 'sd', 'ug', 'yi', 'dv', 'ckb', 'ku']);

/**
 * Angular dependency-injection token `TRANSLATION_PROVIDER` for providing translation provider.
 * @zh Angular 依赖注入令牌 `TRANSLATION_PROVIDER`，用于提供与注入翻译文本提供者。
 */
export const TRANSLATION_PROVIDER = new InjectionToken('Injection token for translation providers.');

/**
 * Interface `TranslationProvider` defining the contract and properties for translation provider.
 * @zh 接口 `TranslationProvider`，定义翻译文本提供者的数据结构契约与属性规范。
 */
export interface TranslationProvider {
  /**
   * Property `name` (`string`) storing name.
   * @zh 属性 `name`（类型：`string`），用于存储或配置名称。
   */
  name: string;
  /**
   * Property `source` (`string`) storing source.
   * @zh 属性 `source`（类型：`string`），用于存储或配置源。
   */
  source: string;
}

/**
 * Injectable Angular service `TranslationService` managing translation service state and operations in `src/translator`.
 * @zh 可注入的 Angular 服务 `TranslationService`，管理 `src/translator` 中的翻译文本服务状态与业务操作。
 */
@Injectable({
  providedIn: 'root'
})
export class TranslationService {
  /**
   * Property `defaultLang` (`string`) storing default lang.
   * @zh 属性 `defaultLang`（类型：`string`），用于存储或配置默认语言。
   */
  defaultLang: string;
  /**
   * Property `userLang` (`string`) storing user lang.
   * @zh 属性 `userLang`（类型：`string`），用于存储或配置用户语言。
   */
  userLang: string;
  /**
   * Monotonic language-switch generation counter used to discard stale async load responses.
   * @zh 单调递增的语言切换世代号，用于丢弃过期的异步加载响应。
   */
  private _langEpoch = 0;
  /**
   * Currently targeted language for active `loadTranslation` requests.
   * @zh 当前 `loadTranslation` 请求对应的目标语言。
   */
  private _activeTargetLang?: string;

  /**
   * Creates an instance of `TranslationService` and initializes its dependencies and internal state.
   * @zh 创建 `TranslationService` 实例，并初始化其依赖项与内部状态。
   * @param translate - Injected or initial translate (`TranslateService`) / 注入或传入的翻译（`TranslateService`）
   * @param customLoader - Injected or initial custom loader (`TranslateLoaderService`) / 注入或传入的自定义加载器（`TranslateLoaderService`）
   * @param providers - Injected or initial providers (`TranslationProvider[]`) / 注入或传入的提供者列表（`TranslationProvider[]`）
   */
  constructor(public translate: TranslateService,
    public customLoader: TranslateLoaderService,
    @Optional() @Inject(TRANSLATION_PROVIDER) providers: TranslationProvider[]) {

    this.translate.currentLoader = customLoader;
    this.defaultLang = 'zh_CN';
    this.customLoader.setDefaultLang(this.defaultLang);

    // 先定下 userLang，再注册 TRANSLATION_PROVIDER：addTranslationFolder 靠 userLang 决定加载哪种语言，
    // 之前顺序反了，userLang 还是空就走 loadTranslation(zh_CN)，加载完 `translate.use('zh_CN')` 把全局语言切回中文
    // （手机端非中文进 /m/detail、/m/form 被拉回中文的根因之一，M5-7）。
    let localCookie = CookieStorage.getCookie('localex');

    if (localCookie && localCookie.value) {
      this.userLang = localCookie.value;
    } else {
      const browserCultureLang = this.translate.getBrowserCultureLang();
      if (browserCultureLang == 'zh') {
        this.userLang = 'zh_CN';
      } else if (browserCultureLang == 'en') {
        this.userLang = 'en_US';
      } else {
        this.userLang = browserCultureLang ? browserCultureLang.replace('-', '_') : this.defaultLang;
      }
    }

    // 先完成所有 TRANSLATION_PROVIDER 注册，再调用 setDefaultLang，
    // 避免 customLoader.providers 为空时将 translations[defaultLang] 永久占位成空对象 {}。
    const hasProviders = Boolean(providers && providers.length > 0);
    if (hasProviders) {
      for (const provider of providers) {
        if (!this.customLoader.providerRegistered(provider.name)) {
          this.customLoader.registerProvider(provider.name, provider.source);
        }
      }
    }

    if (hasProviders) {
      // 词典还在路上时 currentLang / defaultLang 就要是对的：请求头语言、品牌名、日期格式等在启动时只读一次。
      translate.currentLang = this.userLang;
      translate.defaultLang = this.defaultLang;
      this.applyDocumentDirection(this.userLang);
      // 走 loadTranslation 而不是 use：加载完要发 onTranslationChange，页面标题、桌面等靠它刷新。
      void this.loadTranslation(this.userLang, this.defaultLang);
      translate.setDefaultLang(this.defaultLang);
    } else {
      translate.setDefaultLang(this.defaultLang);
      this.use(this.userLang);
    }
  }


  /**
   * Clears empty placeholder translation caches so newly registered providers can be loaded on demand.
   * @zh 清理空对象词典缓存占位，使新注册提供者在后续加载或切换语言时可正常拉取。
   */
  private resetEmptyLangCaches(): void {
    const translations = this.translate?.translations;
    if (!translations || typeof this.translate?.resetLang !== 'function') {
      return;
    }
    for (const lang of Object.keys(translations)) {
      const dict = translations[lang];
      if (dict && typeof dict === 'object' && Object.keys(dict).length === 0) {
        this.translate.resetLang(lang);
      }
    }
  }

  /**
   * Executes `addI10Folder` to handle add i10 folder.
   * @zh 执行 `addI10Folder`，用于添加I10文件夹。
   * @param name - name parameter (`string`) / 名称参数（`string`）
   * @param path - path parameter (`string`) / 路径参数（`string`）
   */
  addI10Folder(name: string = '', path: string = '') {
    if (!this.customLoader.providerRegistered(name)) {
      this.customLoader.registerProvider(name, path);
      this.resetEmptyLangCaches();
      if (this.userLang) {
        this.loadI10(this.userLang, this.defaultLang);
      } else {
        this.loadI10(this.defaultLang);
      }
    }
  }

  /**
   * Executes `loadI10` to handle load i10.
   * @zh 执行 `loadI10`，用于加载I10。
   * @param lang - lang parameter (`string`) / 语言参数（`string`）
   * @param fallback - fallback parameter (`string`) / fallback参数（`string`）
   */
  loadI10(lang: string, fallback?: string) {
    this.translate.getTranslation(lang).subscribe(
      () => {
        /*
         * 原来这里是 `L10n.load(res)` —— 把词典塞进旧组件库的静态本地化注册表,
         * 供旧组件读自己的内置文案。那批组件已随清场删除,
         * 注册表没有了读者(`L10n` 全库零外部引用),连同 `l10n.ts` 一起删。
         *
         * 订阅本身留着:它的另一个作用是**触发词典加载**,失败时走下面的
         * fallback 分支换语言重试。去掉订阅会把这条重试路一起去掉。
         */
      },
      () => {
        if (fallback && fallback !== lang) {
          this.loadI10(fallback);
        }
      }
    );
  }

   /**
    * Executes `addTranslationFolder` to handle add translation folder.
    * @zh 执行 `addTranslationFolder`，用于添加翻译文本文件夹。
    * @param name - name parameter (`string`) / 名称参数（`string`）
    * @param path - path parameter (`string`) / 路径参数（`string`）
    */
   addTranslationFolder(name: string = '', path: string = '') {
    if (!this.customLoader.providerRegistered(name)) {
      this.customLoader.registerProvider(name, path);
      this.resetEmptyLangCaches();
    }
    if (this.userLang) {
      void this.loadTranslation(this.userLang, this.defaultLang);
    } else {
      void this.loadTranslation(this.defaultLang);
    }
  }
  /**
   * Executes `changeLang` to handle change lang.
   * @zh 执行 `changeLang`，用于变更语言。
   * @param lang - lang parameter (`string`) / 语言参数（`string`）
   */
  changeLang(lang: string) {
    this.userLang = lang;
    this._activeTargetLang = lang;
    this._langEpoch++;
    this.applyDocumentDirection(lang);
    //load file
    void this._loadTranslationWithEpoch(lang, undefined, this._langEpoch);
  }

  /**
   * Publishes the active locale and text direction to `<html>` / `<body>` (single entry point).
   *
   * 方向按语言计算:优先 `getLocaleDirection`(需已注册 locale 数据),未注册时回退到 RTL 语言前缀表
   * (ar/he/fa/ur 等)。LTR 语言一律恢复 ltr。若应用在我们上次写入之后自行改过 `dir`,
   * 且语言方向没有变化,则尊重应用的显式设置,不再覆盖。
   * @zh 按语言设置 html / body 的 dir 与 lang。
   */
  applyDocumentDirection(lang: string) {
    if (typeof document === 'undefined' || !document.documentElement) {
      return;
    }
    const root = document.documentElement;
    const computed = TranslationService.directionOf(lang);
    const current = root.getAttribute('dir');
    const appOverrode = this.lastAppliedDir !== undefined
      && current !== this.lastAppliedDir
      && computed === this.lastComputedDir;
    if (!appOverrode) {
      root.setAttribute('dir', computed);
      if (document.body) {
        document.body.setAttribute('dir', computed);
      }
      this.lastAppliedDir = computed;
    }
    this.lastComputedDir = computed;
    root.setAttribute('lang', (lang || '').replace('_', '-'));
  }

  /** 上次由本服务写入的方向。 */
  private lastAppliedDir?: 'ltr' | 'rtl';
  /** 上次按语言计算出的方向。 */
  private lastComputedDir?: 'ltr' | 'rtl';

  /**
   * Computes text direction for a language code (`ar_SA`, `ar-SA`, `he`...).
   * @zh 计算语言的文字方向。
   */
  static directionOf(lang: string): 'ltr' | 'rtl' {
    const code = (lang || '').replace('_', '-');
    try {
      return getLocaleDirection(code) === 'rtl' ? 'rtl' : 'ltr';
    } catch {
      const prefix = code.split('-')[0].toLowerCase();
      return RTL_LANG_PREFIXES.has(prefix) ? 'rtl' : 'ltr';
    }
  }

  /**
   * Executes `loadTranslation` to handle load translation.
   * @zh 执行 `loadTranslation`，用于加载翻译文本。
   * @param lang - lang parameter (`string`) / 语言参数（`string`）
   * @param fallback - fallback parameter (`string`) / fallback参数（`string`）
   */
  async loadTranslation(lang: string, fallback?: string): Promise<void> {
    if (this._activeTargetLang !== lang) {
      this._langEpoch++;
      this._activeTargetLang = lang;
    }
    const epoch = this._langEpoch;
    await this._loadTranslationWithEpoch(lang, fallback, epoch);
  }

  /**
   * Loads translations for a language under a specific generation epoch, discarding stale completions.
   * @zh 在指定世代号下加载翻译文本，若期间发生新的语言切换则丢弃过期结果。
   * @param lang - lang parameter (`string`) / 语言参数（`string`）
   * @param fallback - fallback parameter (`string`) / 回退语言参数（`string`）
   * @param epoch - epoch parameter (`number`) / 语言切换世代号（`number`）
   */
  private _loadTranslationWithEpoch(lang: string, fallback: string | undefined, epoch: number): Promise<void> {
    // 在订阅回调里同步切换：词典已缓存时，changeLang() 返回后立即 instant() 就要拿到新语言。
    return new Promise<void>((resolve) => {
      this.translate.getTranslation(lang).pipe(take(1)).subscribe({
        next: () => {
          if (epoch === this._langEpoch) {
            // 真正切到哪个语言（含加载失败后退回的 fallback）就按它同步方向：
            // changeLang 只按「请求的」语言设过方向，退回时若不重设，会出现中文词条配 rtl（R6）
            this.applyDocumentDirection(lang);
            this.translate.use(lang);
            this.onTranslationChanged(lang);
          }
          resolve();
        },
        error: () => {
          // 并发加载多个目录时，别的目录可能已经把该语言加载好了，这时不退回
          const loaded = Object.keys(this.translate.translations?.[lang] ?? {}).length > 0;
          if (epoch === this._langEpoch && !loaded && fallback && fallback !== lang) {
            this._loadTranslationWithEpoch(fallback, undefined, epoch).then(resolve);
          } else {
            resolve();
          }
        },
        complete: () => resolve(),
      });
    });
  }


  /**
   * Executes `onTranslationChanged` to handle on translation changed.
   * @zh 执行 `onTranslationChanged`，用于当翻译文本已变更。
   * @param lang - lang parameter (`string`) / 语言参数（`string`）
   */
  onTranslationChanged(lang: string): void {
    this.translate?.onTranslationChange?.next({
      lang: lang,
      translations: this.customLoader?.getFullTranslationJSON?.(lang) ?? {}
    });
  }

  /**
   * Sets the target language for translations.
   * @param lang Code name for the language
   * @returns Translations available for the language

   * @zh 执行 `use`，用于使用。
   */
  use(lang: string) {
    this.customLoader.init(lang);
    this.applyDocumentDirection(lang);
    if (
      lang !== this.translate.currentLang &&
      typeof this.customLoader.hasUnfetchedProviders === 'function' &&
      this.customLoader.hasUnfetchedProviders(lang) &&
      typeof this.translate.resetLang === 'function'
    ) {
      this.translate.resetLang(lang);
    }
    return this.translate.use(lang);
  }

  /**
   * Gets the translation for the supplied key.
   * @param key Key to translate
   * @param interpolateParams String(s) to be interpolated into the main message
   * @returns Translated text

   * @zh 执行 `get`，用于获取。
   */
  get(key: string | Array<string>, interpolateParams?: Object) {
    return this.translate.get(key, interpolateParams);
  }

  /**
   * Directly returns the translation for the supplied key.
   * @param key Key to translate
   * @param interpolateParams String(s) to be interpolated into the main message
   * @returns Translated text

   * @zh 执行 `instant`，用于即时。
   */
  instant(key: string | Array<string>, interpolateParams?: Object) {
    return key ? this.translate.instant(key, interpolateParams) : '';
  }
}

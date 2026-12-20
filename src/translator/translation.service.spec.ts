/**
 * @fileoverview TranslationService 文档方向(dir)单测。
 * @zh 覆盖 ar_SA → rtl、en_US / zh_CN → ltr、往返切换、应用显式设置不被覆盖。
 */

import { EMPTY, of, throwError } from 'rxjs';
import { TranslationService } from './translation.service';
import { TranslateService } from './translate.service';
import { TranslateLoaderService } from './translate-loader.service';

function make(lang: string, getTranslation: TranslateService['getTranslation'] = () => EMPTY): TranslationService {
  // 用真实类的原型造实例(不跑构造器),再把用到的方法替换成桩,不需要任何类型逃逸。
  const translate: TranslateService = Object.create(TranslateService.prototype);
  translate.setDefaultLang = () => undefined;
  translate.getBrowserCultureLang = () => lang;
  translate.use = () => of({});
  translate.getTranslation = getTranslation;
  const loader: TranslateLoaderService = Object.create(TranslateLoaderService.prototype);
  loader.setDefaultLang = () => undefined;
  loader.init = () => undefined;
  return new TranslationService(translate, loader, []);
}

describe('TranslationService 文档方向', () => {
  const html = () => document.documentElement;
  const body = () => document.body;

  beforeEach(() => {
    html().removeAttribute('dir');
    body().removeAttribute('dir');
  });

  it('构造时 ar_SA → html/body 均为 rtl', () => {
    make('ar-SA');
    expect(html().getAttribute('dir')).toBe('rtl');
    expect(body().getAttribute('dir')).toBe('rtl');
  });

  it('en_US、zh_CN → ltr', () => {
    const svc = make('en');
    expect(html().getAttribute('dir')).toBe('ltr');
    svc.changeLang('zh_CN');
    expect(html().getAttribute('dir')).toBe('ltr');
    expect(body().getAttribute('dir')).toBe('ltr');
  });

  it('切换往返:en_US → ar_SA → zh_CN → ar_SA → en_US', () => {
    const svc = make('en');
    const seq: Array<[string, string]> = [
      ['ar_SA', 'rtl'], ['zh_CN', 'ltr'], ['ar_SA', 'rtl'], ['en_US', 'ltr'],
    ];
    for (const [lang, dir] of seq) {
      svc.changeLang(lang);
      expect(html().getAttribute('dir')).toBe(dir);
      expect(body().getAttribute('dir')).toBe(dir);
      expect(html().getAttribute('lang')).toBe(lang.replace('_', '-'));
    }
  });

  it('其它 RTL 语种(he、fa、ur)走回退表', () => {
    for (const l of ['he_IL', 'fa_IR', 'ur_PK']) {
      expect(TranslationService.directionOf(l)).toBe('rtl');
    }
    expect(TranslationService.directionOf('')).toBe('ltr');
  });

  it('应用显式改过 dir 且语言方向不变时不覆盖;语言方向变化时按语言', () => {
    const svc = make('en');
    html().setAttribute('dir', 'rtl'); // 应用显式设置
    svc.applyDocumentDirection('zh_CN'); // 仍是 LTR 语言
    expect(html().getAttribute('dir')).toBe('rtl');
    svc.changeLang('ar_SA');
    expect(html().getAttribute('dir')).toBe('rtl');
    svc.changeLang('en_US');
    expect(html().getAttribute('dir')).toBe('ltr');
  });

  it('加载失败退回 fallback 时方向跟着 fallback 走（ar_SA 失败 → zh_CN 为 ltr）', async () => {
    const svc = make('en', (l: string) => (l === 'ar_SA' ? throwError(() => new Error('404')) : of({})));
    svc.changeLang('ar_SA');
    expect(html().getAttribute('dir')).toBe('rtl');
    await svc.loadTranslation('ar_SA', 'zh_CN');
    expect(html().getAttribute('dir')).toBe('ltr');
    expect(body().getAttribute('dir')).toBe('ltr');
  });

  it('加载成功时方向与语言一致（loadTranslation 直接调用也同步）', async () => {
    const svc = make('en', () => of({}));
    await svc.loadTranslation('ar_SA');
    expect(html().getAttribute('dir')).toBe('rtl');
  });
});

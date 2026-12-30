import { ChangeDetectorRef } from '@angular/core';
import { of } from 'rxjs';
import { TranslateFakeCompiler } from './translate.compiler';
import { TranslateDefaultParser } from './translate.parser';
import { TranslatePipe } from './translate.pipe';
import { TranslateService } from './translate.service';
import { TranslateStore } from './translate.store';

describe('翻译管道', () => {
  function pipe() {
    const loader = { getTranslation: () => of({ DELETE: { TITLE: '删除' }, GET: '取', LIST: ['甲', '乙'] }) };
    const service = new TranslateService(new TranslateStore(), loader, new TranslateFakeCompiler(), new TranslateDefaultParser(),
      { handle: () => undefined }, true, false, false, 'zh_CN');
    service.use('zh_CN');
    const ref: ChangeDetectorRef = Object.create({ markForCheck: () => undefined });
    return new TranslatePipe(service, ref);
  }

  it('文字正好与一组词条同名时照原文显示，不出现 [object Object]', () => {
    expect(pipe().transform('DELETE')).toBe('DELETE');
  });

  it('普通词条、分组里的词条、没有的词条、数组不受影响', () => {
    expect(pipe().transform('GET')).toBe('取');
    expect(pipe().transform('DELETE.TITLE')).toBe('删除');
    expect(pipe().transform('PATCH')).toBe('PATCH');
    expect(pipe().transform('LIST')).toEqual(['甲', '乙']);
  });
});

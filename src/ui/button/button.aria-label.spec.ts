/**
 * @fileoverview 无文字图标按钮自动带 aria-label 的单测（CT-30：演化页工具条 34 个图标钮只有悬停提示）。
 * @zh 无文字图标钮的 aria-label 等于翻译后的提示；有可见文字的不加；显式 ariaLabel 优先。
 */
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { TranslateModule, TranslateService } from '@dotos1/dui/translator';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { FontLoaderService } from '@dotos1/dui/common/icon';
import { ButtonModule } from './button.ext.module';
import { ButtonComponent } from './button.component';

describe('dui-button 无文字图标钮的 aria-label', () => {
  function render(config: Record<string, unknown>): HTMLElement {
    const fixture: ComponentFixture<ButtonComponent> = TestBed.createComponent(ButtonComponent);
    fixture.componentInstance.config = config;
    fixture.componentInstance.init(config);
    fixture.detectChanges();
    return fixture.nativeElement.querySelector('button') as HTMLElement;
  }

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [NoopAnimationsModule, TranslateModule.forRoot(), ButtonModule],
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: 'apiBase', useValue: '/api' }, { provide: FontLoaderService, useValue: {} }] });
    const ts = TestBed.inject(TranslateService);
    ts.setTranslation('zh_CN', { 'tip.zoom': '放大' }, true);
    ts.use('zh_CN');
  });

  it('图标钮（mat-icon-button）的 aria-label 等于翻译后的 text', () => {
    const b = render({ type: 'mat-icon-button', icon: 'zoom_in', text: 'tip.zoom' });
    expect(b.getAttribute('aria-label')).toBe('放大');
  });

  it('只有 toolTip、没有文字的 mat-button 取翻译后的 toolTip', () => {
    const b = render({ type: 'mat-button', icon: 'zoom_in', toolTip: 'tip.zoom' });
    expect(b.getAttribute('aria-label')).toBe('放大');
  });

  it('有可见文字的按钮不设置 aria-label', () => {
    const b = render({ type: 'mat-button', icon: 'zoom_in', text: 'tip.zoom', toolTip: 'tip.zoom' });
    expect(b.hasAttribute('aria-label')).toBe(false);
  });

  it('显式 ariaLabel 优先', () => {
    const b = render({ type: 'mat-icon-button', icon: 'zoom_in', text: 'tip.zoom', ariaLabel: '自定义名称' });
    expect(b.getAttribute('aria-label')).toBe('自定义名称');
  });
});

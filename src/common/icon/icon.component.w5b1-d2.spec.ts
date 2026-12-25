/**
 * @fileoverview Wave 5B-1 Batch D2 regression tests for `IconComponent` (T3_ts_dui-S05-01, T3_ts_dui-S05-02).
 * @zh Wave 5B-1 Batch D2 回归测试：`IconComponent`（SVG URL 安全校验与命名空间隔离、前缀解析与空值重置）。
 */

import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MatIconRegistry } from '@angular/material/icon';
import { DomSanitizer } from '@angular/platform-browser';
import { TranslateService } from '@dotos1/dui/translator';
import { IconModule } from './icon.module';
import { IconComponent } from './icon.component';
import { FontLoaderService } from './font-loader.service';

@Component({
  template: `<dui-icon [value]="iconValue"></dui-icon>`,
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Default,
})
class IconHostComponent {
  iconValue = '';
}

describe('IconComponent (W5B1-D2: S05-01 & S05-02)', () => {
  let httpMock: HttpTestingController;
  let loadFontsSpy: jasmine.Spy;
  let matIconRegistry: MatIconRegistry;
  let domSanitizer: DomSanitizer;

  beforeEach(() => {
    loadFontsSpy = jasmine.createSpy('loadFonts').and.resolveTo(undefined);
    TestBed.configureTestingModule({
      imports: [IconModule],
      declarations: [IconHostComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: 'apiBase', useValue: '/api' },
        { provide: TranslateService, useValue: {} },
        { provide: FontLoaderService, useValue: { loadFonts: loadFontsSpy } },
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
    matIconRegistry = TestBed.inject(MatIconRegistry);
    domSanitizer = TestBed.inject(DomSanitizer);
  });

  afterEach(() => {
    httpMock.verify();
  });

  describe('S05-01: SVG URL allowlist, DOM sanitization, and global registry isolation', () => {
    it('negative: blocks protocol-relative, cross-origin, script/data schemes, traversal, upload endpoints, and invalid names', () => {
      const bypassSpy = spyOn(domSanitizer, 'bypassSecurityTrustResourceUrl').and.callThrough();
      const addSvgSpy = spyOn(matIconRegistry, 'addSvgIcon').and.callThrough();
      const addNsSpy = spyOn(matIconRegistry, 'addSvgIconInNamespace').and.callThrough();

      const fixture = TestBed.createComponent(IconHostComponent);
      const maliciousValues = [
        'SVG:xss://attacker.example/xss.svg',
        'SVG:xss:https://attacker.example/assets/xss.svg',
        'SVG:xss:http://evil.invalid/icon.svg',
        'SVG:xss:javascript:alert(1)',
        'SVG:xss:data:image/svg+xml,<svg onload=alert(1)>',
        'SVG:xss:/api/utils/file/download?id=1',
        'SVG:xss:/uploads/user-evil.svg',
        'SVG:xss:/assets/../uploads/xss.svg',
        'SVG:xss:/assets/%2e%2e/uploads/xss.svg',
        'SVG:bad/name:/assets/svgicon/ok.svg',
      ];

      for (const bad of maliciousValues) {
        fixture.componentInstance.iconValue = bad;
        fixture.detectChanges();
        const iconCmp = fixture.debugElement.children[0].componentInstance as IconComponent;
        expect(iconCmp.value).toBe('');
      }

      expect(bypassSpy).not.toHaveBeenCalled();
      expect(addSvgSpy).not.toHaveBeenCalled();
      expect(addNsSpy).not.toHaveBeenCalled();
    });

    it('positive & isolation: allows same-origin static /assets/*.svg without overwriting global MatIconRegistry names', () => {
      const addDefaultSpy = spyOn(matIconRegistry, 'addSvgIcon').and.callThrough();
      const addNsSpy = spyOn(matIconRegistry, 'addSvgIconInNamespace').and.callThrough();

      const fixture = TestBed.createComponent(IconHostComponent);
      fixture.componentInstance.iconValue = 'SVG:home:/assets/svgicon/edit/table-large.svg';
      fixture.detectChanges();

      const iconCmp = fixture.debugElement.children[0].componentInstance as IconComponent;
      expect(iconCmp.iconType).toBe('SVG');
      expect(iconCmp.value.startsWith('dui-svg:home__')).toBe(true);
      expect(addDefaultSpy).not.toHaveBeenCalled();
      expect(addNsSpy).toHaveBeenCalledTimes(1);

      const req = httpMock.expectOne('/assets/svgicon/edit/table-large.svg');
      req.flush('<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0"/></svg>');
    });

    it('positive & security: same-origin full URL with scheme is preserved (not truncated) and controlled /lib/icon/svg response is sanitized', () => {
      const origin = window.location.origin;
      const customUrl = `${origin}/api/lib/icon/svg?id=42&type=custom`;
      const addLiteralNsSpy = spyOn(matIconRegistry, 'addSvgIconLiteralInNamespace').and.callThrough();

      const fixture = TestBed.createComponent(IconHostComponent);
      fixture.componentInstance.iconValue = `SVG:my_custom:${customUrl}`;
      fixture.detectChanges();

      const req = httpMock.expectOne(customUrl);
      req.flush(
        '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(1)</script><foreignObject><b>x</b></foreignObject><path d="M1 1"/></svg>'
      );

      expect(addLiteralNsSpy).toHaveBeenCalledTimes(1);
      const registeredHtml = String(addLiteralNsSpy.calls.argsFor(0)[2]);
      expect(registeredHtml).not.toContain('<script');
      expect(registeredHtml).not.toContain('onload');
      expect(registeredHtml).not.toContain('foreignObject');
      expect(registeredHtml).toContain('<path');
    });
  });

  describe('S05-02: Strict colon prefix matching, URL preservation, fontSet guard, and empty reset', () => {
    it('negative: built-in Material icons "font_download" and "font_download_off" do NOT mis-match "font" branch or crash', () => {
      const fixture = TestBed.createComponent(IconHostComponent);

      fixture.componentInstance.iconValue = 'font_download';
      expect(() => fixture.detectChanges()).not.toThrow();
      const iconCmp = fixture.debugElement.children[0].componentInstance as IconComponent;
      expect(iconCmp.iconType).toBe('FONT');
      expect(iconCmp.value).toBe('font_download');
      const matIconEl = fixture.nativeElement.querySelector('mat-icon') as HTMLElement;
      expect(matIconEl.textContent?.trim()).toBe('font_download');

      fixture.componentInstance.iconValue = 'font_download_off';
      expect(() => fixture.detectChanges()).not.toThrow();
      expect(iconCmp.iconType).toBe('FONT');
      expect(iconCmp.value).toBe('font_download_off');
    });

    it('positive: preserves full URL with scheme and port in EXTRA:family:codepoint:url', async () => {
      const fixture = TestBed.createComponent(IconHostComponent);
      fixture.componentInstance.iconValue = 'EXTRA:CustomGlyph:e901:https://cdn.example.com:8443/assets/fonts/glyph.woff2';
      fixture.detectChanges();

      expect(loadFontsSpy).toHaveBeenCalledWith(
        'CustomGlyph',
        'https://cdn.example.com:8443/assets/fonts/glyph.woff2',
        700
      );
      await Promise.resolve();
      const iconCmp = fixture.debugElement.children[0].componentInstance as IconComponent;
      expect(iconCmp.iconType).toBe('EXTRA');
      expect(iconCmp.value).toBe(String.fromCharCode(0xe901));
      expect(iconCmp.fontStyle).toEqual({ 'font-family': 'CustomGlyph' });
    });

    it('positive: clearing value resets icon state and prevents stale icon or stale async EXTRA callback', async () => {
      let resolveFont!: () => void;
      loadFontsSpy.and.callFake(() => new Promise<void>((res) => { resolveFont = res; }));

      const fixture = TestBed.createComponent(IconHostComponent);
      fixture.componentInstance.iconValue = 'FONT:settings';
      fixture.detectChanges();
      const iconCmp = fixture.debugElement.children[0].componentInstance as IconComponent;
      expect(iconCmp.value).toBe('settings');

      // Start async EXTRA load then clear value before it resolves
      fixture.componentInstance.iconValue = 'EXTRA:SlowFont:e902:/assets/slow.woff2';
      fixture.detectChanges();
      fixture.componentInstance.iconValue = '';
      fixture.detectChanges();

      expect(iconCmp.iconType).toBe('FONT');
      expect(iconCmp.value).toBe('');
      expect(iconCmp.fontStyle).toBeUndefined();
      expect(iconCmp.fontSet).toBe('');

      // Late resolution of SlowFont must NOT overwrite cleared icon
      resolveFont();
      await Promise.resolve();
      expect(iconCmp.iconType).toBe('FONT');
      expect(iconCmp.value).toBe('');
    });
  });
});

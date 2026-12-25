/**
 * @fileoverview Regression tests for Wave 5B-1 Batch D9 items T3_ts_dui-S20-07 and T3_ts_dui-S20-09 (IconPicker XSS & Field events).
 * @zh Wave 5B-1 Batch D9 `T3_ts_dui-S20-07` 与 `T3_ts_dui-S20-09` 回归测试：SVG 白名单净化/资源 URL 校验与 IconPickerField 选中/清除变更通知。
 */

import { ChangeDetectorRef, ElementRef, NgZone, Renderer2, ViewContainerRef } from '@angular/core';
import { FormControl } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { MatIconRegistry } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import { DomSanitizer } from '@angular/platform-browser';
import { Overlay } from '@angular/cdk/overlay';
import { DialogService } from '@dotos1/dui/common/dialogs';
import { FontLoaderService, IconPickerService } from '@dotos1/dui/common/icon';
import { ThemeService } from '@dotos1/dui/theme';
import { TranslateService } from '@dotos1/dui/translator';
import { IconPickerComponent } from './icon-picker.component';
import { IconPickerField } from './icon-picker.field';

describe('IconPickerComponent SVG sanitization & URL validation (T3_ts_dui-S20-07)', () => {
  let component: IconPickerComponent;
  let sanitizerStub: jasmine.SpyObj<DomSanitizer>;
  let matIconRegistryStub: jasmine.SpyObj<MatIconRegistry>;
  let sanitizeSvgFn: (raw: string) => string;

  beforeEach(() => {
    sanitizerStub = jasmine.createSpyObj<DomSanitizer>('DomSanitizer', [
      'bypassSecurityTrustHtml',
      'bypassSecurityTrustResourceUrl',
    ]);
    sanitizerStub.bypassSecurityTrustHtml.and.callFake((v: string) => v);
    sanitizerStub.bypassSecurityTrustResourceUrl.and.callFake((v: string) => v);

    matIconRegistryStub = jasmine.createSpyObj<MatIconRegistry>('MatIconRegistry', [
      'addSvgIcon',
      'addSvgIconLiteral',
    ]);
    const translateStub = jasmine.createSpyObj<TranslateService>('TranslateService', ['instant']);
    translateStub.instant.and.callFake((k: string) => k);

    component = new IconPickerComponent(
      new ElementRef(document.createElement('div')),
      jasmine.createSpyObj<Renderer2>('Renderer2', ['setStyle']),
      jasmine.createSpyObj<ChangeDetectorRef>('ChangeDetectorRef', ['detectChanges']),
      jasmine.createSpyObj<HttpClient>('HttpClient', ['get']),
      jasmine.createSpyObj<IconPickerService>('IconPickerService', ['getIcons']),
      matIconRegistryStub,
      sanitizerStub,
      translateStub,
      jasmine.createSpyObj<ThemeService>('ThemeService', ['setTheme']),
      jasmine.createSpyObj<FontLoaderService>('FontLoaderService', ['loadFonts']),
      '/api'
    );
    sanitizeSvgFn = (raw: string): string => {
      const fn = Reflect.get(component, 'sanitizeSvg');
      if (typeof fn !== 'function') {
        throw new Error('sanitizeSvg missing');
      }
      return String(fn.call(component, raw));
    };
  });

  it('preserves legitimate static vector SVG elements, gradients, and safe presentation styles', () => {
    const validSvg: string =
      '<svg viewBox="0 0 24 24" width="36px" height="36px">' +
      '<defs><linearGradient id="grad1"><stop offset="0%" stop-color="#00ff00"/></linearGradient></defs>' +
      '<path d="M2 2h20v20H2z" fill="url(#grad1)" style="opacity: 0.85; stroke: #333"/>' +
      '</svg>';

    const out: string = sanitizeSvgFn(validSvg);
    expect(out).toContain('<svg');
    expect(out).toContain('viewBox="0 0 24 24"');
    expect(out).toContain('linearGradient');
    expect(out).toContain('d="M2 2h20v20H2z"');
    expect(out).toContain('fill="url(#grad1)"');
    expect(out).toContain('opacity: 0.85');
  });

  it('strips scripts, event handlers and executable links', () => {
    const attackVectors: string[] = [
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script><path d="M0 0" onclick="alert(1)"/></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg"><a href="javascript:alert(1)"><rect width="10" height="10"/></a></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg"><a href="java&#9;script:alert(1)"><circle r="5"/></a></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg"><a><set attributeName="href" to="javascript:alert(1)"/></a></svg>',
      '<svg><desc><img src=x onerror=alert(1)></desc><foreignObject><iframe src="javascript:alert(1)"></iframe></foreignObject></svg>',
    ];
    for (const payload of attackVectors) {
      const sanitized: string = sanitizeSvgFn(payload).toLowerCase();
      expect(sanitized).toContain('<svg');
      for (const bad of ['script:', '<script', '<set', '<foreignobject', '<iframe', 'onerror', 'onclick', 'alert(']) {
        expect(sanitized).not.toContain(bad);
      }
    }
  });

  it('keeps style / class / use / gradient that exported icons rely on for their colours', () => {
    const out: string = sanitizeSvgFn(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><style>.a{fill:#f00}</style>' +
      '<defs><path id="p" d="M0 0h8v8z"/></defs><use href="#p" class="a"/><animate attributeName="opacity" values="0;1"/></svg>'
    );
    expect(out).toContain('.a{fill:#f00}');
    expect(out).toContain('<use href="#p" class="a"');
    expect(out).toContain('<animate');
  });

  it('skips a custom icon whose content is not SVG instead of throwing for the whole category', () => {
    expect(() => component.addCustomIcons({ meta_name: 'bad', svg: 'not svg' })).not.toThrow();
    expect(matIconRegistryStub.addSvgIconLiteral).not.toHaveBeenCalled();
    component.addCustomIcons({ meta_name: 'ok', svg: '<svg><path d="M0 0"/></svg>' });
    expect(matIconRegistryStub.addSvgIconLiteral).toHaveBeenCalledTimes(1);
  });

  it('registers http(s) icon urls (relative, absolute, CDN) and rejects executable or inline urls', () => {
    const good = ['/assets/map/svg/point/maki/airport.svg', 'assets/icons/home.svg', 'https://cdn.example/icon.svg'];
    for (const url of good) {
      component.addIcons({ name: 'ok', url });
      expect(sanitizerStub.bypassSecurityTrustResourceUrl).toHaveBeenCalledWith(url);
    }
    expect(matIconRegistryStub.addSvgIcon).toHaveBeenCalledTimes(good.length);

    matIconRegistryStub.addSvgIcon.calls.reset();
    for (const url of ['javascript:alert(1)', 'java\tscript:alert(1)', 'data:image/svg+xml,<svg onload=alert(1)></svg>', 'vbscript:msgbox(1)', '']) {
      component.addIcons({ name: 'bad', url });
    }
    expect(matIconRegistryStub.addSvgIcon).not.toHaveBeenCalled();
  });
});

describe('IconPickerField _selectAndClose & clear change notifications (T3_ts_dui-S20-09)', () => {
  let fieldComp: IconPickerField;
  let fieldChangeSpy: jasmine.Spy;
  let selectedChangedSpy: jasmine.Spy;

  beforeEach(() => {
    const hostEl = document.createElement('div');
    hostEl.appendChild(document.createElement('input'));
    const translateStub = jasmine.createSpyObj<TranslateService>('TranslateService', ['instant']);
    translateStub.instant.and.callFake((k: string) => k);

    fieldComp = new IconPickerField(
      new ElementRef(hostEl),
      jasmine.createSpyObj<DialogService>('DialogService', ['open']),
      jasmine.createSpyObj<Overlay>('Overlay', ['create']),
      new NgZone({ enableLongStackTrace: false }),
      jasmine.createSpyObj<ViewContainerRef>('ViewContainerRef', ['clear']),
      translateStub,
      jasmine.createSpyObj<FontLoaderService>('FontLoaderService', ['loadFonts']),
      null,
      jasmine.createSpyObj<ChangeDetectorRef>('ChangeDetectorRef', ['detectChanges']),
      jasmine.createSpyObj<Renderer2>('Renderer2', ['setStyle']),
      document
    );

    const formControl = new FormControl<string | null>(null);
    fieldChangeSpy = jasmine.createSpy('fieldChange');
    selectedChangedSpy = jasmine.createSpy('selectedChanged');
    fieldComp.field = {
      key: 'icon',
      name: 'icon',
      allow: ['material', 'svg'],
      formControl,
      change: fieldChangeSpy,
    };
    fieldComp._mapInput = jasmine.createSpyObj<MatInput>('MatInput', ['focus', 'ngDoCheck']);
    fieldComp.selectedChanged.subscribe(selectedChangedSpy);
    fieldComp.ngOnInit();
  });

  it('preserves SVG object metadata and emits change once on selection, not on duplicate re-selection', () => {
    const svgVal = {
      type: 'SVG',
      value: 'SVG:airport:/assets/map/svg/airport.svg',
      text: 'airport',
    };

    fieldComp._selectAndClose(svgVal);

    expect(fieldComp._type).toBe('SVG');
    expect(fieldComp.value).toBe('SVG:airport:/assets/map/svg/airport.svg');
    expect(fieldComp.formControl.value).toBe('SVG:airport:/assets/map/svg/airport.svg');
    expect(selectedChangedSpy).toHaveBeenCalledTimes(1);
    expect(fieldChangeSpy).toHaveBeenCalledTimes(1);
    expect(fieldChangeSpy).toHaveBeenCalledWith(fieldComp.field, 'SVG:airport:/assets/map/svg/airport.svg');

    // Selecting identical SVG icon again must NOT fire a duplicate change event
    fieldComp._selectAndClose(svgVal);
    expect(selectedChangedSpy).toHaveBeenCalledTimes(1);
    expect(fieldChangeSpy).toHaveBeenCalledTimes(1);
  });

  it('stores the full FONT: string in the form control (saved format) and emits change only when value changes', () => {
    const fontVal = {
      type: 'FONT',
      value: 'FONT:home',
      text: 'home',
    };

    fieldComp._selectAndClose(fontVal);

    expect(fieldComp._type).toBe('FONT');
    expect(fieldComp.value).toBe('home');
    expect(fieldComp.formControl.value).toBe('FONT:home');
    expect(selectedChangedSpy).toHaveBeenCalledTimes(1);
    expect(fieldChangeSpy).toHaveBeenCalledTimes(1);

    // Re-selecting same FONT icon must NOT spuriously emit change
    fieldComp._selectAndClose(fontVal);
    expect(selectedChangedSpy).toHaveBeenCalledTimes(1);
    expect(fieldChangeSpy).toHaveBeenCalledTimes(1);
  });

  it('emits change once on clear() and remains idempotent when invoked twice from bubbled template clicks', () => {
    fieldComp._selectAndClose({ type: 'COLOR', value: '#ff0000', text: 'Red' });
    expect(fieldComp._type).toBe('COLOR');
    expect(fieldComp.value).toBe('#ff0000');

    selectedChangedSpy.calls.reset();
    fieldChangeSpy.calls.reset();

    // Simulate <mat-icon (click)="clear()"> bubbling to <button (click)="clear()">
    fieldComp.clear();
    fieldComp.clear();

    expect(fieldComp.value).toBeFalsy();
    expect(fieldComp.formControl.value).toBeNull();
    expect(fieldComp.field.inputValue).toBeUndefined();
    expect(selectedChangedSpy).toHaveBeenCalledTimes(1);
    expect(fieldChangeSpy).toHaveBeenCalledTimes(1);
  });
});

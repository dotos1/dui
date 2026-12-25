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

describe('IconPickerComponent SVG allowlist sanitization & URL validation (T3_ts_dui-S20-07)', () => {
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
    expect(out).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(out).toContain('viewBox="0 0 24 24"');
    expect(out).toContain('linearGradient');
    expect(out).toContain('d="M2 2h20v20H2z"');
    expect(out).toContain('fill="url(#grad1)"');
    expect(out).toContain('opacity: 0.85');
  });

  it('blocks XSS bypass vectors: set/animate, a/data:, control-char javascript:, use, style, foreignObject, and namespace confusion', () => {
    const attackVectors: string[] = [
      '<svg xmlns="http://www.w3.org/2000/svg"><a href="javascript:alert(1)"><rect width="10" height="10"/></a></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg"><a href="&#x01;javascript:alert(1)"><circle r="5"/></a></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg"><a href="data:text/html,<script>alert(1)</script>"><path d="M0 0"/></a></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg"><set attributeName="href" to="javascript:alert(1)"/><animate attributeName="onbegin" to="alert(1)"/></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg"><use href="data:image/svg+xml,<svg id=x onload=alert(1)></svg>#x"/></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg"><style>body{background:url(javascript:alert(1))}</style><path d="M0 0" onclick="alert(1)" style="fill:url(https://evil.test/x);color:red"/></svg>',
      '<svg><desc><img src=x onerror=alert(1)></desc><foreignObject><iframe src="javascript:alert(1)"></iframe></foreignObject></svg>',
    ];

    for (const payload of attackVectors) {
      const sanitized: string = sanitizeSvgFn(payload);
      expect(sanitized.toLowerCase()).not.toContain('javascript:');
      expect(sanitized.toLowerCase()).not.toContain('data:');
      expect(sanitized.toLowerCase()).not.toContain('<script');
      expect(sanitized.toLowerCase()).not.toContain('<set');
      expect(sanitized.toLowerCase()).not.toContain('<animate');
      expect(sanitized.toLowerCase()).not.toContain('<use');
      expect(sanitized.toLowerCase()).not.toContain('<a ');
      expect(sanitized.toLowerCase()).not.toContain('<style');
      expect(sanitized.toLowerCase()).not.toContain('<foreignobject');
      expect(sanitized.toLowerCase()).not.toContain('<iframe');
      expect(sanitized.toLowerCase()).not.toContain('<img');
      expect(sanitized.toLowerCase()).not.toContain('onerror');
      expect(sanitized.toLowerCase()).not.toContain('onclick');
      expect(sanitized.toLowerCase()).not.toContain('evil.test');
    }
  });

  it('registers safe same-origin SVG icon URLs in addIcons and rejects dangerous or cross-origin URLs', () => {
    component.addIcons({ name: 'airport', url: '/assets/map/svg/point/maki/airport.svg' });
    component.addIcons({ name: 'relative', url: 'assets/icons/home.svg' });
    expect(matIconRegistryStub.addSvgIcon).toHaveBeenCalledTimes(2);
    expect(sanitizerStub.bypassSecurityTrustResourceUrl).toHaveBeenCalledWith('/assets/map/svg/point/maki/airport.svg');
    expect(sanitizerStub.bypassSecurityTrustResourceUrl).toHaveBeenCalledWith('assets/icons/home.svg');

    matIconRegistryStub.addSvgIcon.calls.reset();
    sanitizerStub.bypassSecurityTrustResourceUrl.calls.reset();

    const unsafeUrls: string[] = [
      'javascript:alert(1)',
      'data:image/svg+xml,<svg onload=alert(1)></svg>',
      'https://evil.example/icon.svg',
      '//evil.example/icon.svg',
      '/\\evil.example/icon.svg',
      'vbscript:msgbox(1)',
      '',
    ];
    for (const badUrl of unsafeUrls) {
      component.addIcons({ name: 'bad', url: badUrl });
    }
    expect(matIconRegistryStub.addSvgIcon).not.toHaveBeenCalled();
    expect(sanitizerStub.bypassSecurityTrustResourceUrl).not.toHaveBeenCalled();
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
    expect(fieldComp.field.inputValue).toBe('airport');
    expect(selectedChangedSpy).toHaveBeenCalledTimes(1);
    expect(fieldChangeSpy).toHaveBeenCalledTimes(1);
    expect(fieldChangeSpy).toHaveBeenCalledWith(fieldComp.field, 'SVG:airport:/assets/map/svg/airport.svg');

    // Selecting identical SVG icon again must NOT fire a duplicate change event
    fieldComp._selectAndClose(svgVal);
    expect(selectedChangedSpy).toHaveBeenCalledTimes(1);
    expect(fieldChangeSpy).toHaveBeenCalledTimes(1);
  });

  it('strips FONT: prefix when allow includes material, syncs formControl, and emits change only when value changes', () => {
    const fontVal = {
      type: 'FONT',
      value: 'FONT:home',
      text: 'home',
    };

    fieldComp._selectAndClose(fontVal);

    expect(fieldComp._type).toBe('FONT');
    expect(fieldComp.value).toBe('home');
    expect(fieldComp.formControl.value).toBe('home');
    expect(fieldComp.field.inputValue).toBe('home');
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
    expect(fieldComp.field.inputValue).toBe('Red');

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

/**
 * @fileoverview Regression tests for TriggerField #matPrefix null-icon guard and SVG URL allowlist (Wave 5D Stage 1 Batch dui-u4, Items T3_ts_dui-S15-07 & T3_ts_dui-S15-09).
 * @zh TriggerField 模板空 icon 判空与 SVG 路径安全白名单回归测试（Wave 5D Stage 1 Batch dui-u4，缺陷 T3_ts_dui-S15-07 / T3_ts_dui-S15-09）。
 */

import { CommonModule } from '@angular/common';
import {
  Component,
  NO_ERRORS_SCHEMA,
  Pipe,
  PipeTransform,
  TemplateRef,
  ViewChild,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatIconRegistry } from '@angular/material/icon';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Overlay } from '@angular/cdk/overlay';
import { DialogService } from '@dotos1/dui/common/dialogs';
import { TranslateService } from '@dotos1/dui/translator';
import { FieldConfig } from '@dotos1/dui/core/form';
import { TriggerField } from './trigger.field';

@Pipe({ name: 'translate', standalone: false })
class MockTranslatePipe implements PipeTransform {
  transform(value: string): string {
    return value ?? '';
  }
}

@Component({
  selector: 'trigger-prefix-host',
  template: `
    <trigger-field #tf></trigger-field>
    <div class="prefix-slot">
      <ng-container *ngTemplateOutlet="prefixTpl"></ng-container>
    </div>
  `,
  standalone: false,
})
class TriggerPrefixHostComponent {
  @ViewChild('tf', { static: true }) triggerField!: TriggerField;
  prefixTpl: TemplateRef<unknown> | null = null;
}

interface TriggerInitHarness {
  field: Record<string, unknown>;
  matIconRegistry: { addSvgIcon: jasmine.Spy };
  domSanitizer: { bypassSecurityTrustResourceUrl: jasmine.Spy };
  translate: { instant: (k: string) => string };
  init(): void;
}

function makeInitHarness(icon: unknown): {
  comp: TriggerInitHarness;
  addSvgIconSpy: jasmine.Spy;
  bypassSpy: jasmine.Spy;
} {
  const addSvgIconSpy = jasmine.createSpy('addSvgIcon');
  const bypassSpy = jasmine
    .createSpy('bypassSecurityTrustResourceUrl')
    .and.callFake((v: string): SafeResourceUrl => v);
  const comp: TriggerInitHarness = Object.create(TriggerField.prototype);
  comp.matIconRegistry = { addSvgIcon: addSvgIconSpy };
  comp.domSanitizer = { bypassSecurityTrustResourceUrl: bypassSpy };
  comp.translate = { instant: (k: string) => k };
  comp.field = {
    name: 'picker',
    icon,
    formControl: new FormControl(''),
  };
  return { comp, addSvgIconSpy, bypassSpy };
}

describe('TriggerField.init SVG URL allowlist (Wave 5D dui-u4 / T3_ts_dui-S15-09)', () => {
  it('allows local static assets/**/*.svg paths and registers them preserving directory prefix', () => {
    const allowedPaths = [
      { input: 'assets/svg/calendar.svg', expectedName: 'assets/svg/calendar' },
      { input: '/assets/svgicon/account/user-profile.svg', expectedName: '/assets/svgicon/account/user-profile' },
      { input: '  assets/icons/my_icon.v2.svg  ', expectedName: 'assets/icons/my_icon.v2' },
      {
        input: 'assets/map/svg/point/well/34 OIL-COMPLETED.svg',
        expectedName: 'assets/map/svg/point/well/34 OIL-COMPLETED',
      },
    ];

    for (const item of allowedPaths) {
      const { comp, addSvgIconSpy, bypassSpy } = makeInitHarness(item.input);
      comp.init();
      const trimmed = item.input.trim();
      expect(bypassSpy).toHaveBeenCalledTimes(1);
      expect(bypassSpy).toHaveBeenCalledWith(trimmed);
      expect(addSvgIconSpy).toHaveBeenCalledTimes(1);
      expect(addSvgIconSpy).toHaveBeenCalledWith(item.expectedName, trimmed);
      expect(comp.field['icon']).toBe(item.expectedName);
    }
  });

  it('rejects external schemes, data:/javascript:, protocol-relative, traversal, query, backslash, and non-assets SVG URLs', () => {
    const maliciousPaths = [
      'https://evil.example/assets/xss.svg',
      'http://evil.example/assets/xss.svg',
      '//evil.example/assets/xss.svg',
      'javascript:alert(1)//svg',
      'data:image/svg+xml,<svg onload=alert(1)/>',
      '/assets/../secret.svg',
      'assets/svg/../../etc/passwd.svg',
      'assets/svg/%2e%2e/secret.svg',
      'assets/svg/icon.svg?payload=1',
      'assets/svg/icon.svg#hash',
      'assets\\svg\\icon.svg',
      'assets/svg/icon.svg\n',
      '/static/other/icon.svg',
      'svg-only-without-assets-prefix',
    ];

    for (const bad of maliciousPaths) {
      const { comp, addSvgIconSpy, bypassSpy } = makeInitHarness(bad);
      comp.init();
      expect(bypassSpy).not.toHaveBeenCalled();
      expect(addSvgIconSpy).not.toHaveBeenCalled();
      expect(comp.field['icon']).toBe('');
    }
  });

  it('leaves non-SVG font icon names untouched without calling bypassSecurityTrustResourceUrl', () => {
    const { comp, addSvgIconSpy, bypassSpy } = makeInitHarness('search');
    comp.init();
    expect(bypassSpy).not.toHaveBeenCalled();
    expect(addSvgIconSpy).not.toHaveBeenCalled();
    expect(comp.field['icon']).toBe('search');
  });
});

describe('TriggerField #matPrefix template null-icon guard (Wave 5D dui-u4 / T3_ts_dui-S15-07)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CommonModule, ReactiveFormsModule],
      declarations: [TriggerField, TriggerPrefixHostComponent, MockTranslatePipe],
      providers: [
        { provide: DialogService, useValue: {} },
        { provide: Overlay, useValue: {} },
        { provide: MatIconRegistry, useValue: { addSvgIcon: jasmine.createSpy('addSvgIcon') } },
        {
          provide: DomSanitizer,
          useValue: {
            bypassSecurityTrustResourceUrl: jasmine
              .createSpy('bypassSecurityTrustResourceUrl')
              .and.callFake((v: string): SafeResourceUrl => v),
          },
        },
        { provide: TranslateService, useValue: { instant: (k: string) => k } },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  });

  function renderPrefixWithIcon(icon?: string): HTMLElement {
    const fixture = TestBed.createComponent(TriggerPrefixHostComponent);
    const field: FieldConfig = {
      name: 'dept',
      icon,
      formControl: new FormControl(''),
    };
    fixture.componentInstance.triggerField.field = field;
    fixture.detectChanges();
    // 模拟 WrapperFormField/WrapperEditorField 渲染 MatField.ngAfterViewInit 挂载的 #matPrefix 模板
    expect(fixture.componentInstance.triggerField.matPrefix).toBeDefined();
    fixture.componentInstance.prefixTpl = fixture.componentInstance.triggerField.matPrefix;
    expect(() => {
      fixture.componentInstance.triggerField.detectRef.markForCheck();
      fixture.detectChanges();
    }).not.toThrow();
    return fixture.nativeElement as HTMLElement;
  }

  it('renders #matPrefix cleanly without throwing TypeError when field.icon is undefined or empty', () => {
    const elUndefined = renderPrefixWithIcon(undefined);
    expect(elUndefined.querySelectorAll('.prefix-slot mat-icon').length).toBe(0);

    const elEmpty = renderPrefixWithIcon('');
    expect(elEmpty.querySelectorAll('.prefix-slot mat-icon').length).toBe(0);
  });

  it('renders the font icon branch and svgIcon branch respectively when field.icon is configured', () => {
    const elFont = renderPrefixWithIcon('search');
    const fontIcons = elFont.querySelectorAll('.prefix-slot mat-icon');
    expect(fontIcons.length).toBe(1);
    expect(fontIcons[0].textContent?.trim()).toBe('search');

    const elSvg = renderPrefixWithIcon('assets/svg/calendar');
    const svgIcons = elSvg.querySelectorAll('.prefix-slot mat-icon');
    expect(svgIcons.length).toBe(1);
    expect(svgIcons[0].textContent?.trim()).toBe('');
    expect(Reflect.get(svgIcons[0], 'svgIcon')).toBe('assets/svg/calendar');
  });
});

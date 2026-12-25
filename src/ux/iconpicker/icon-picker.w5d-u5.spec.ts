import { ChangeDetectorRef, Component, ElementRef, EventEmitter, NgZone, Renderer2, ViewContainerRef } from '@angular/core';
import { FormControl, FormsModule, NG_VALIDATORS, NG_VALUE_ACCESSOR, ReactiveFormsModule } from '@angular/forms';
import { TestBed } from '@angular/core/testing';
import { Overlay } from '@angular/cdk/overlay';
import { HttpClient } from '@angular/common/http';
import { MatIconRegistry } from '@angular/material/icon';
import { DomSanitizer } from '@angular/platform-browser';
import { Subject } from 'rxjs';
import { DialogService } from '@dotos1/dui/common/dialogs';
import { FontLoaderService, IconPickerService } from '@dotos1/dui/common/icon';
import { ThemeService } from '@dotos1/dui/theme';
import { LangChangeEvent, TranslateService, TranslationService } from '@dotos1/dui/translator';
import { IconPickerComponent } from './icon-picker.component';
import { IconPickerField } from './icon-picker.field';
import { IconPickerModule } from './icon-picker.module';

interface PickedFontPayload {
  type?: string;
  value?: string;
  text?: string;
}

interface InternalFormControlWithCallbacks extends FormControl {
  _onChange?: Array<(value: unknown) => void>;
}

function createMockTranslate(): TranslateService {
  return {
    instant: (key: string) => key,
    getBrowserCultureLang: () => 'zh_CN',
    addLangs: () => undefined,
    setDefaultLang: () => undefined,
    use: () => new Subject<unknown>(),
    setTranslation: () => undefined,
    onLangChange: new EventEmitter<LangChangeEvent>(),
  } as Partial<TranslateService> as TranslateService;
}

function createIconPickerField(): {
  fieldComp: IconPickerField;
  markForCheckSpy: jasmine.Spy;
} {
  const hostEl = document.createElement('div');
  const inputChild = document.createElement('input');
  hostEl.appendChild(inputChild);
  const elementRef = new ElementRef<HTMLElement>(hostEl);
  const markForCheckSpy = jasmine.createSpy('markForCheck');
  const cdr = {
    markForCheck: markForCheckSpy,
    detectChanges: jasmine.createSpy('detectChanges'),
  } as Partial<ChangeDetectorRef> as ChangeDetectorRef;
  const renderer2 = {} as Partial<Renderer2> as Renderer2;
  const dialogService = {} as Partial<DialogService> as DialogService;
  const overlay = {} as Partial<Overlay> as Overlay;
  const ngZone = {} as Partial<NgZone> as NgZone;
  const vcr = {} as Partial<ViewContainerRef> as ViewContainerRef;
  const fontLoader = {} as Partial<FontLoaderService> as FontLoaderService;

  const fieldComp = new IconPickerField(
    elementRef,
    dialogService,
    overlay,
    ngZone,
    vcr,
    createMockTranslate(),
    fontLoader,
    null,
    cdr,
    renderer2,
    document
  );
  return { fieldComp, markForCheckSpy };
}

@Component({
  template: `<icon-picker-field [formControl]="control"></icon-picker-field>`,
  standalone: false,
})
class ReactiveHostComponent {
  control = new FormControl('FONT:home');
}

@Component({
  template: `<icon-picker-field [formControl]="control"></icon-picker-field>`,
  standalone: false,
})
class DisabledReactiveHostComponent {
  control = new FormControl({ value: 'FONT:home', disabled: true });
}

@Component({
  template: `<icon-picker-field [(ngModel)]="iconValue"></icon-picker-field>`,
  standalone: false,
})
class NgModelHostComponent {
  iconValue = 'FONT:settings';
}

describe('IconPickerComponent & IconPickerField (W5D-U5 / S20-08, S20-10, S20-11)', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  describe('S20-08: toHex & selectFontIcon preserve full Unicode codepoints', () => {
    function createPickerComponent(): {
      comp: IconPickerComponent;
      picked: PickedFontPayload[];
      closedCount: () => number;
    } {
      let closes = 0;
      const picked: PickedFontPayload[] = [];
      const elRef = new ElementRef<HTMLElement>(document.createElement('div'));
      const renderer = {} as Partial<Renderer2> as Renderer2;
      const cdr = { markForCheck: jasmine.createSpy('markForCheck') } as Partial<ChangeDetectorRef> as ChangeDetectorRef;
      const http = {} as Partial<HttpClient> as HttpClient;
      const service = {} as Partial<IconPickerService> as IconPickerService;
      const matIconRegistry = {} as Partial<MatIconRegistry> as MatIconRegistry;
      const sanitizer = {} as Partial<DomSanitizer> as DomSanitizer;
      const themeService = {} as Partial<ThemeService> as ThemeService;
      const fontLoader = {} as Partial<FontLoaderService> as FontLoaderService;
      const comp = new IconPickerComponent(
        elRef,
        renderer,
        cdr,
        http,
        service,
        matIconRegistry,
        sanitizer,
        createMockTranslate(),
        themeService,
        fontLoader,
        ''
      );
      comp.host = {
        _selectAndClose: (val: PickedFontPayload) => picked.push(val),
        close: () => {
          closes += 1;
        },
      } as Partial<IconPickerField> as IconPickerField;
      return { comp, picked, closedCount: () => closes };
    }

    it('positive: encodes low byte, PUA 4-digit hex (0xE000-0xF8FF), and astral codepoints without truncation', () => {
      const { comp } = createPickerComponent();
      expect(comp.toHex(0x00)).toBe('00');
      expect(comp.toHex(0x05)).toBe('05');
      expect(comp.toHex(0x21)).toBe('21');
      expect(comp.toHex(0xff)).toBe('FF');
      expect(comp.toHex(0xe000)).toBe('E000');
      expect(comp.toHex(0xe905)).toBe('E905');
      expect(comp.toHex(0xf8ff)).toBe('F8FF');
      expect(comp.toHex(0x1f600)).toBe('1F600');
    });

    it('positive: selectFontIcon round-trips PUA glyph through EXTRA:family:codepoint:url', () => {
      const { comp, picked, closedCount } = createPickerComponent();
      const glyph = String.fromCharCode(0xe905);
      comp.selectFontIcon({
        id: glyph,
        name: 'custom-oil',
        url: '/assets/fonts/custom.woff2',
      });

      expect(picked.length).toBe(1);
      expect(picked[0].type).toBe('EXTRA');
      expect(picked[0].value).toBe('EXTRA:custom-oil:E905:/assets/fonts/custom.woff2');
      expect(closedCount()).toBe(1);

      const parts = (picked[0].value ?? '').split(':');
      expect(String.fromCharCode(parseInt(parts[2], 16))).toBe(glyph);
    });

    it('negative: handles invalid, negative, NaN, and empty glyph values gracefully', () => {
      const { comp, picked } = createPickerComponent();
      expect(comp.toHex(NaN)).toBe('00');
      expect(comp.toHex(-16)).toBe('00');
      expect(comp.toHex(Infinity)).toBe('00');

      comp.selectFontIcon({ id: '', name: 'empty-glyph', url: '/assets/empty.woff2' });
      expect(picked[0].value).toBe('EXTRA:empty-glyph:00:/assets/empty.woff2');
    });
  });

  describe('S20-10: ControlValueAccessor and Validator contract on IconPickerField', () => {
    it('positive: supports standalone [formControl] binding via TestBed without TypeError or 0ms macrotask crash', async () => {
      TestBed.configureTestingModule({
        imports: [IconPickerModule, ReactiveFormsModule],
        declarations: [ReactiveHostComponent],
        providers: [
          { provide: TranslateService, useValue: createMockTranslate() },
          { provide: TranslationService, useValue: { loadTranslations: () => undefined, addTranslationFolder: () => undefined } },
          { provide: DialogService, useValue: {} },
          { provide: FontLoaderService, useValue: { loadFonts: () => Promise.resolve() } },
        ],
      });

      const fixture = TestBed.createComponent(ReactiveHostComponent);
      expect(() => fixture.detectChanges()).not.toThrow();

      // 等待宏任务队列刷新，验证 MatField.ngAfterViewInit 的 0ms setTimeout 不会因缺少 field.option 抛错
      await new Promise<void>((resolve) => setTimeout(resolve, 0));

      const debugEl = fixture.debugElement.children[0];
      const fieldInstance = debugEl.componentInstance as IconPickerField;
      const accessors = debugEl.injector.get(NG_VALUE_ACCESSOR);
      const validators = debugEl.injector.get(NG_VALIDATORS);

      expect(accessors).toContain(fieldInstance);
      expect(validators).toContain(fieldInstance);
      expect(fieldInstance.value).toBe('home');
      expect(fixture.componentInstance.control.valid).toBe(true);

      fixture.componentInstance.control.disable();
      expect(fieldInstance.disabled).toBe(true);
      fixture.componentInstance.control.enable();
      expect(fieldInstance.disabled).toBe(false);

      fieldInstance._selectAndClose({ value: 'FONT:star', type: 'FONT' });
      expect(fixture.componentInstance.control.value).toBe('FONT:star');
      expect(fixture.componentInstance.control.touched).toBe(true);

      fixture.destroy();
    });

    it('positive: synchronizes initial disabled state from FormControl to fallback formControl on first render', async () => {
      TestBed.configureTestingModule({
        imports: [IconPickerModule, ReactiveFormsModule],
        declarations: [DisabledReactiveHostComponent],
        providers: [
          { provide: TranslateService, useValue: createMockTranslate() },
          { provide: TranslationService, useValue: { loadTranslations: () => undefined, addTranslationFolder: () => undefined } },
          { provide: DialogService, useValue: {} },
          { provide: FontLoaderService, useValue: { loadFonts: () => Promise.resolve() } },
        ],
      });

      const fixture = TestBed.createComponent(DisabledReactiveHostComponent);
      expect(() => fixture.detectChanges()).not.toThrow();
      await new Promise<void>((resolve) => setTimeout(resolve, 0));

      const fieldInstance = fixture.debugElement.children[0].componentInstance as IconPickerField;
      expect(fieldInstance.disabled).toBe(true);
      expect(fieldInstance.formControl.disabled).toBe(true);
      expect(fieldInstance.value).toBe('home');

      fixture.destroy();
    });

    it('positive: supports [(ngModel)] two-way binding without crashing or 0ms macrotask errors', async () => {
      TestBed.configureTestingModule({
        imports: [IconPickerModule, FormsModule],
        declarations: [NgModelHostComponent],
        providers: [
          { provide: TranslateService, useValue: createMockTranslate() },
          { provide: TranslationService, useValue: { loadTranslations: () => undefined, addTranslationFolder: () => undefined } },
          { provide: DialogService, useValue: {} },
          { provide: FontLoaderService, useValue: { loadFonts: () => Promise.resolve() } },
        ],
      });

      const fixture = TestBed.createComponent(NgModelHostComponent);
      expect(() => fixture.detectChanges()).not.toThrow();
      await fixture.whenStable();
      await new Promise<void>((resolve) => setTimeout(resolve, 0));

      const fieldInstance = fixture.debugElement.children[0].componentInstance as IconPickerField;
      expect(fieldInstance.value).toBe('settings');

      fieldInstance._selectAndClose({ value: 'SVG:logo:/assets/logo.svg', type: 'SVG' });
      fixture.detectChanges();
      expect(fixture.componentInstance.iconValue).toBe('SVG:logo:/assets/logo.svg');

      fixture.destroy();
    });

    it('negative: writeValue/setDisabledState/validate/clear work safely without field config', () => {
      const { fieldComp, markForCheckSpy } = createIconPickerField();
      const onChangeSpy = jasmine.createSpy('onChange');
      const onTouchedSpy = jasmine.createSpy('onTouched');

      fieldComp.registerOnChange(onChangeSpy);
      fieldComp.registerOnTouched(onTouchedSpy);
      expect(() => fieldComp.ngOnInit()).not.toThrow();

      fieldComp.writeValue('SVG:custom:/icons/custom.svg');
      expect(fieldComp._type).toBe('SVG');
      expect(fieldComp.value).toBe('SVG:custom:/icons/custom.svg');
      expect(markForCheckSpy).toHaveBeenCalled();

      fieldComp.writeValue(null);
      expect(fieldComp._type).toBe('UNKNOWN');
      expect(fieldComp.value).toBeUndefined();

      fieldComp.setDisabledState(true);
      expect(fieldComp.disabled).toBe(true);
      expect(fieldComp.validate(new FormControl(''))).toBeNull();

      fieldComp.value = 'FONT:check';
      expect(onChangeSpy).toHaveBeenCalledWith('FONT:check');

      fieldComp.clear();
      expect(onTouchedSpy).toHaveBeenCalled();
      expect(fieldComp.value).toBeNull();

      expect(() => fieldComp.ngOnDestroy()).not.toThrow();
    });
  });

  describe('S20-11: formControl.registerOnChange cleanup in ngOnDestroy', () => {
    it('positive: receives model-to-view updates from external FormControl while alive', () => {
      const { fieldComp } = createIconPickerField();
      const externalControl = new FormControl('');
      fieldComp.field = { formControl: externalControl };

      fieldComp.ngOnInit();
      externalControl.setValue('FONT:alarm', { emitEvent: false });
      expect(fieldComp._type).toBe('FONT');
      expect(fieldComp.value).toBe('alarm');

      externalControl.setValue('SVG:map:/assets/map.svg', { emitEvent: false });
      expect(fieldComp._type).toBe('SVG');
      expect(fieldComp.value).toBe('SVG:map:/assets/map.svg');

      fieldComp.ngOnDestroy();
    });

    it('negative: unregisters onChange listener on ngOnDestroy and does not leak callbacks on long-lived FormControl', () => {
      const externalControl: InternalFormControlWithCallbacks = new FormControl('');
      const baselineCallbacks = externalControl._onChange?.length ?? 0;

      const { fieldComp: first } = createIconPickerField();
      first.field = { formControl: externalControl };
      first.ngOnInit();
      expect(externalControl._onChange?.length).toBe(baselineCallbacks + 1);

      externalControl.setValue('FONT:home', { emitEvent: false });
      expect(first.value).toBe('home');

      first.ngOnDestroy();
      expect(externalControl._onChange?.length).toBe(baselineCallbacks);

      // Mutating the long-lived FormControl after destruction must NOT invoke the destroyed component
      externalControl.setValue('FONT:delete', { emitEvent: false });
      expect(first.value).toBe('home');

      // Repeated mount/unmount cycles must not accumulate listeners
      for (let i = 0; i < 5; i++) {
        const { fieldComp: transient } = createIconPickerField();
        transient.field = { formControl: externalControl };
        transient.ngOnInit();
        transient.ngOnDestroy();
      }
      expect(externalControl._onChange?.length).toBe(baselineCallbacks);
    });
  });
});

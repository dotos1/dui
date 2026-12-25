import { ChangeDetectorRef, ElementRef, Injector, Renderer2 } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { MatSelectChange } from '@angular/material/select';
import { Router } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { FieldConfig } from '@dotos1/dui/core/form';
import { LocalStorageService } from '@dotos1/dui/core/storage';
import { DotosConfig, DotosConfigService, ThemeService } from '@dotos1/dui/theme';
import { TranslateService } from '@dotos1/dui/translator';
import { LineSizeSelector } from './linesize';

interface CanvasDrawSpy {
  clearRect: jasmine.Spy;
  beginPath: jasmine.Spy;
  moveTo: jasmine.Spy;
  lineTo: jasmine.Spy;
  stroke: jasmine.Spy;
  strokeStyle: string;
  lineWidth: number;
}

interface FakeCanvasElement {
  width: number;
  height: number;
  getContext: (type: string) => CanvasDrawSpy;
}

function createFakeCanvas(): { canvas: FakeCanvasElement; ctx: CanvasDrawSpy } {
  const ctx: CanvasDrawSpy = {
    clearRect: jasmine.createSpy('clearRect'),
    beginPath: jasmine.createSpy('beginPath'),
    moveTo: jasmine.createSpy('moveTo'),
    lineTo: jasmine.createSpy('lineTo'),
    stroke: jasmine.createSpy('stroke'),
    strokeStyle: '',
    lineWidth: 0,
  };
  const canvas: FakeCanvasElement = {
    width: 250,
    height: 16,
    getContext: () => ctx,
  };
  return { canvas, ctx };
}

function createSelector(): {
  comp: LineSizeSelector;
  detectChangesSpy: jasmine.Spy;
} {
  const config$ = new BehaviorSubject<DotosConfig>({} as Partial<DotosConfig> as DotosConfig);
  const dotosConfigService = {
    config: config$.asObservable(),
  } as Partial<DotosConfigService> as DotosConfigService;
  const translate = {} as TranslateService;
  const element = new ElementRef(document.createElement('div'));
  const renderer = {} as Renderer2;
  const router = {} as Router;
  const themeService = {
    getTheme: () => ({ foreground: { text: '#000000' } }),
  } as Partial<ThemeService> as ThemeService;
  const localStore = {
    get: () => ({}),
  } as Partial<LocalStorageService> as LocalStorageService;
  const detectChangesSpy = jasmine.createSpy('detectChanges');
  const cdr = {
    detectChanges: detectChangesSpy,
    markForCheck: jasmine.createSpy('markForCheck'),
  } as Partial<ChangeDetectorRef> as ChangeDetectorRef;
  const injector = {} as Injector;

  const comp = new LineSizeSelector(
    dotosConfigService,
    translate,
    element,
    renderer,
    router,
    themeService,
    localStore,
    cdr,
    injector,
  );
  return { comp, detectChangesSpy };
}

describe('LineSizeSelector (W5B1-D10 / T3_ts_dui-S20-13)', () => {
  it('does not crash when FormControl backfills before ngAfterViewInit and draws cached value once view initializes', () => {
    const { comp } = createSelector();
    const control = new FormControl<number | string | null>(null, [Validators.min(0.5)]);
    const group = new FormGroup({ lineWidth: control });
    const field: FieldConfig = { key: 'lineWidth', formControl: control };

    comp.field = field;

    // Backfill before ViewChild lineSizeTriggerEl is initialized
    expect(() => control.setValue('0.8')).not.toThrow();
    expect(comp.inputValue).toBe('0.8');
    expect(control.value).toBe(0.8);
    expect(group.value.lineWidth).toBe(0.8);
    expect(group.valid).toBe(true);
    expect(comp.sizeOptions.some((opt) => opt.value === '0.8')).toBe(true);

    // Attach canvas ViewChild and run ngAfterViewInit
    const { canvas, ctx } = createFakeCanvas();
    Object.defineProperty(comp, 'lineSizeTriggerEl', {
      value: new ElementRef(canvas),
      configurable: true,
    });
    comp.ngAfterViewInit();

    expect(ctx.stroke).toHaveBeenCalled();
    expect(ctx.lineWidth).toBe(0.8);
    expect(group.value.lineWidth).toBe(0.8);
  });

  it('ignores non-finite values instead of writing NaN to FormControl or crashing', () => {
    const { comp } = createSelector();
    const control = new FormControl<number | null>(2, [Validators.required]);
    const group = new FormGroup({ lineWidth: control });
    comp.field = { key: 'lineWidth', formControl: control };

    const { canvas, ctx } = createFakeCanvas();
    Object.defineProperty(comp, 'lineSizeTriggerEl', {
      value: new ElementRef(canvas),
      configurable: true,
    });
    comp.ngAfterViewInit();
    ctx.stroke.calls.reset();

    expect(() => comp.setValue('not-a-number')).not.toThrow();
    expect(() => comp.setValue(NaN)).not.toThrow();
    expect(() => comp.setValue(Infinity)).not.toThrow();

    expect(control.value).toBe(2);
    expect(group.value.lineWidth).toBe(2);
    expect(Number.isNaN(control.value)).toBe(false);
    expect(ctx.stroke).not.toHaveBeenCalled();
  });

  it('synchronizes parent FormGroup and validators via standard setValue API on selection change', () => {
    const { comp } = createSelector();
    const control = new FormControl<number | string | null>(1, [Validators.max(3)]);
    const group = new FormGroup({ lineWidth: control });
    const fieldChangeSpy = jasmine.createSpy('fieldChange');
    comp.field = {
      key: 'lineWidth',
      formControl: control,
      change: fieldChangeSpy,
    };

    const { canvas, ctx } = createFakeCanvas();
    Object.defineProperty(comp, 'lineSizeTriggerEl', {
      value: new ElementRef(canvas),
      configurable: true,
    });
    comp.ngAfterViewInit();
    expect(group.valid).toBe(true);

    const event = { value: '4' } as MatSelectChange;
    comp.change(event);

    expect(control.value).toBe(4);
    expect(group.value.lineWidth).toBe(4);
    expect(control.valid).toBe(false);
    expect(group.valid).toBe(false);
    expect(ctx.lineWidth).toBe(4);
    expect(fieldChangeSpy).toHaveBeenCalledWith(comp, event);

    comp.ngOnDestroy();
  });
});

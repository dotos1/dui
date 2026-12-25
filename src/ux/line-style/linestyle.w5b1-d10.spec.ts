import { ChangeDetectorRef, ElementRef } from '@angular/core';
import { FormControl, FormGroup } from '@angular/forms';
import { LocalStorageService } from '@dotos1/dui/core/storage';
import { DotosConfigService, ThemeService } from '@dotos1/dui/theme';
import { TranslateService } from '@dotos1/dui/translator';
import { LineStyleSelector } from './linestyle';

function createSelector() {
  const ctx = jasmine.createSpyObj('ctx', ['clearRect', 'beginPath', 'setLineDash', 'moveTo', 'lineTo', 'stroke']);
  const comp = new LineStyleSelector(
    jasmine.createSpyObj<ChangeDetectorRef>('ChangeDetectorRef', ['detectChanges']),
    {} as TranslateService,
    {} as ThemeService,
    {} as LocalStorageService,
    {} as DotosConfigService,
  );
  const initView = () => {
    Object.defineProperty(comp, 'lineStyleTriggerEl', {
      value: new ElementRef({ width: 250, height: 16, getContext: () => ctx }),
      configurable: true,
    });
    comp.ngAfterViewInit();
  };
  return { comp, ctx, initView };
}

describe('LineStyleSelector (W5B1-D10, same defect as T3_ts_dui-S20-13)', () => {
  it('keeps a value backfilled before the view exists and draws it once the view is ready', () => {
    const { comp, ctx, initView } = createSelector();
    const control = new FormControl<string | null>(null);
    const group = new FormGroup({ dash: control });
    comp.field = { key: 'dash', formControl: control };

    expect(() => control.setValue('5,5,5')).not.toThrow();
    initView();

    expect(ctx.setLineDash.calls.mostRecent()?.args).toEqual([['5', '5', '5']]);
    expect(group.value.dash).toBe('5,5,5');
    comp.ngOnDestroy();
  });

  it('does not overwrite a value the control already had when the field was bound', () => {
    const { comp, initView } = createSelector();
    const control = new FormControl<string | null>('12,3,3');
    comp.field = { key: 'dash', formControl: control };
    initView();
    expect(control.value).toBe('12,3,3');
    comp.ngOnDestroy();
  });

  it('writes the picked style back to the parent form', () => {
    const { comp, initView } = createSelector();
    const control = new FormControl<string | null>('1,1,1');
    const group = new FormGroup({ dash: control });
    const change = jasmine.createSpy('change');
    comp.field = { key: 'dash', formControl: control, change };
    initView();
    const event = { value: '15,3,3' };
    comp.change(event);
    expect(group.value.dash).toBe('15,3,3');
    expect(change).toHaveBeenCalledWith(comp, event);
    comp.ngOnDestroy();
  });
});

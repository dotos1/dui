/**
 * @fileoverview Regression tests for FieldSelect clear guard & phone back-guard cleanup (Wave 5B-1 Batch D7, Items T3_ts_dui-S14-03 & T3_ts_dui-S14-04).
 * @zh FieldSelect 清空按钮保护与手机返回键守卫释放回归测试（Wave 5B-1 Batch D7，缺陷 T3_ts_dui-S14-03、T3_ts_dui-S14-04）。
 */

import * as fs from 'fs';
import * as path from 'path';
import { FormControl } from '@angular/forms';
import { Subject } from 'rxjs';
import { FieldSelect } from './select.field';

interface FieldSelectHarness {
  phone: boolean;
  field: Record<string, unknown>;
  disabled: boolean;
  value: unknown;
  formControl: FormControl<unknown>;
  matSelect: { close: jasmine.Spy };
  changeDetector: { detectChanges: jasmine.Spy };
  isAlive: boolean;
  _onDestroy: Subject<void>;
  stateChanges: Subject<void>;
  clear(event?: Event): void;
  openedChanged(opened: boolean): void;
  ngOnDestroy(): void;
}

function makeSelectHarness(
  fieldOverrides: Record<string, unknown> = {},
  isPhone = false,
): { comp: FieldSelectHarness; control: FormControl<unknown>; closeSpy: jasmine.Spy } {
  const control = new FormControl<unknown>('opt_1');
  const closeSpy = jasmine.createSpy('close');
  const comp: FieldSelectHarness = Object.create(FieldSelect.prototype);
  comp.phone = isPhone;
  comp.matSelect = { close: closeSpy };
  comp.changeDetector = { detectChanges: jasmine.createSpy('detectChanges') };
  comp.isAlive = true;
  comp._onDestroy = new Subject<void>();
  comp.stateChanges = new Subject<void>();
  comp.field = {
    formControl: control,
    inputValue: 'Option 1',
    remote: false,
    ...fieldOverrides,
  };
  return { comp, control, closeSpy };
}

describe('FieldSelect clear button & disabled/readonly protection (Wave 5B-1 D7 / T3_ts_dui-S14-03)', () => {
  const html = fs.readFileSync(path.join(__dirname, 'select.field.html'), 'utf8');

  it('guards clear button in template by disabled/readonly/formControl.disabled and avoids duplicate mat-icon click', () => {
    const suffixBlock = html.slice(html.indexOf('#matSuffix'));
    expect(suffixBlock).toContain('!disabled');
    expect(suffixBlock).toContain('!field.readonly');
    expect(suffixBlock).toContain('!formControl?.disabled');
    expect(suffixBlock).toContain('(click)="clear($event)"');
    expect(suffixBlock).not.toContain('<mat-icon (click)');
  });

  it('refuses to clear when field.disabled, field.readonly, or formControl.disabled is true', () => {
    const clickEvent = new MouseEvent('click');
    const stopPropagation = spyOn(clickEvent, 'stopPropagation');

    const disabledCase = makeSelectHarness({ disabled: true });
    disabledCase.comp.clear(clickEvent);
    expect(stopPropagation).toHaveBeenCalledTimes(1);
    expect(disabledCase.control.value).toBe('opt_1');
    expect(disabledCase.comp.field['inputValue']).toBe('Option 1');

    const readonlyCase = makeSelectHarness({ readonly: true });
    readonlyCase.comp.clear(clickEvent);
    expect(readonlyCase.control.value).toBe('opt_1');
    expect(readonlyCase.comp.field['inputValue']).toBe('Option 1');

    const ctrlDisabledCase = makeSelectHarness();
    ctrlDisabledCase.control.disable();
    ctrlDisabledCase.comp.clear(clickEvent);
    expect(ctrlDisabledCase.control.value).toBe('opt_1');
    expect(ctrlDisabledCase.comp.field['inputValue']).toBe('Option 1');
  });

  it('clears value and inputValue and stops event propagation when enabled and editable', () => {
    const clickEvent = new MouseEvent('click');
    const stopPropagation = spyOn(clickEvent, 'stopPropagation');
    const { comp, control } = makeSelectHarness();

    comp.clear(clickEvent);
    expect(stopPropagation).toHaveBeenCalledTimes(1);
    expect(control.value).toBeUndefined();
    expect(comp.field['inputValue']).toBeUndefined();
  });
});

describe('FieldSelect phone _backGuard lifecycle (Wave 5B-1 D7 / T3_ts_dui-S14-04)', () => {
  let pushSpy: jasmine.Spy;
  let backSpy: jasmine.Spy;

  beforeEach(() => {
    pushSpy = spyOn(window.history, 'pushState').and.callFake(() => {});
    backSpy = spyOn(window.history, 'back').and.callFake(() => {
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
  });

  it('releases _backGuard on ngOnDestroy when destroyed while panel is open', () => {
    const { comp, closeSpy } = makeSelectHarness({}, true);

    comp.openedChanged(true);
    expect(pushSpy).toHaveBeenCalledTimes(1);

    // Destroy without openedChanged(false)
    comp.ngOnDestroy();
    expect(backSpy).toHaveBeenCalledTimes(1);

    // A later popstate must NOT invoke close() on the destroyed select
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(closeSpy).not.toHaveBeenCalled();
  });

  it('releases previous _backGuard before pushing a new one on repeated openedChanged(true)', () => {
    const { comp } = makeSelectHarness({}, true);

    comp.openedChanged(true);
    comp.openedChanged(true);
    expect(pushSpy).toHaveBeenCalledTimes(2);
    expect(backSpy).toHaveBeenCalledTimes(1);

    comp.openedChanged(false);
    expect(backSpy).toHaveBeenCalledTimes(2);
  });

  it('closes matSelect on system back (popstate) while open on phone', () => {
    const { comp, closeSpy } = makeSelectHarness({}, true);

    comp.openedChanged(true);
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(closeSpy).toHaveBeenCalledTimes(1);

    // Subsequent ngOnDestroy does not call extra history.back()
    comp.ngOnDestroy();
    expect(backSpy).not.toHaveBeenCalled();
  });
});

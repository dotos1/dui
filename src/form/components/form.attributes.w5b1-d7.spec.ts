/**
 * @fileoverview Regression tests for FormAttributes (Wave 5B-1 Batch D7, Item T3_ts_dui-S13-01).
 * @zh FormAttributes 回归测试（Wave 5B-1 Batch D7，缺陷 T3_ts_dui-S13-01）。
 */

import { ElementRef, Renderer2, SimpleChange } from '@angular/core';
import { FormControl } from '@angular/forms';
import { FieldConfig } from '@dotos1/dui/core/form';
import { TranslateService } from '@dotos1/dui/translator';
import { FormAttributes } from './form.attributes';

function createMockRenderer(): {
  renderer: Renderer2;
  attrs: Map<string, string>;
  setAttribute: jasmine.Spy;
  removeAttribute: jasmine.Spy;
} {
  const attrs = new Map<string, string>();
  const setAttribute = jasmine.createSpy('setAttribute').and.callFake((el: HTMLElement, name: string, value: string) => {
    attrs.set(name, value);
    el.setAttribute(name, value);
  });
  const removeAttribute = jasmine.createSpy('removeAttribute').and.callFake((el: HTMLElement, name: string) => {
    attrs.delete(name);
    el.removeAttribute(name);
  });
  const renderer: Renderer2 = Object.assign(Object.create(Renderer2.prototype), {
    setAttribute,
    removeAttribute,
    listen: jasmine.createSpy('listen').and.returnValue(() => {}),
  });
  return { renderer, attrs, setAttribute, removeAttribute };
}

describe('FormAttributes (Wave 5B-1 D7 / T3_ts_dui-S13-01)', () => {
  it('syncs all 11 uiAttributes from field to DOM and updates/removes on change', () => {
    const input = document.createElement('input');
    const { renderer, attrs } = createMockRenderer();
    const dir = new FormAttributes(renderer, new ElementRef(input), document);

    const field: FieldConfig = {
      name: 'qty',
      required: true,
      pattern: '^[0-9]+$',
      minLength: 1,
      maxLength: 5,
      min: 0,
      max: 100,
      tabindex: 0,
      placeholder: 'Enter quantity',
      readonly: true,
      disabled: true,
      step: 2,
    };
    dir.field = field;
    dir.ngDoCheck();

    expect(attrs.get('required')).toBe('required');
    expect(attrs.get('pattern')).toBe('^[0-9]+$');
    expect(attrs.get('minLength')).toBe('1');
    expect(attrs.get('maxLength')).toBe('5');
    expect(attrs.get('min')).toBe('0');
    expect(attrs.get('max')).toBe('100');
    expect(attrs.get('tabindex')).toBe('0');
    expect(attrs.get('placeholder')).toBe('Enter quantity');
    expect(attrs.get('readonly')).toBe('readonly');
    expect(attrs.get('disabled')).toBe('disabled');
    expect(attrs.get('step')).toBe('2');

    // Updating and clearing attributes reflects on DOM
    field.required = false;
    field.maxLength = 10;
    field.min = undefined;
    dir.ngDoCheck();

    expect(attrs.has('required')).toBe(false);
    expect(attrs.get('maxLength')).toBe('10');
    expect(attrs.has('min')).toBe(false);
  });

  it('does not clobber pre-existing host readonly attribute when field.readonly is initially false', () => {
    const input = document.createElement('input');
    input.setAttribute('readonly', 'true');
    const { renderer, removeAttribute } = createMockRenderer();
    const dir = new FormAttributes(renderer, new ElementRef(input), document);

    dir.field = { readonly: false };
    dir.ngDoCheck();

    expect(removeAttribute).not.toHaveBeenCalledWith(input, 'readonly');
    expect(input.getAttribute('readonly')).toBe('true');
  });

  it('guards against null/undefined field in ngOnChanges, ngDoCheck, onFocus, onBlur, onChange', () => {
    const input = document.createElement('input');
    const { renderer } = createMockRenderer();
    const dir = new FormAttributes(renderer, new ElementRef(input), document);

    dir.field = undefined as never;
    expect(() => dir.ngOnChanges({ field: new SimpleChange(undefined, undefined, true) })).not.toThrow();
    expect(() => dir.ngDoCheck()).not.toThrow();
    expect(() => dir.onFocus(new Event('focus'))).not.toThrow();
    expect(() => dir.onBlur(new Event('blur'))).not.toThrow();
    expect(() => dir.onChange(new Event('change'))).not.toThrow();
  });

  it('still invokes field focus, blur, change callbacks and marks formControl dirty', () => {
    const input = document.createElement('input');
    const { renderer } = createMockRenderer();
    const dir = new FormAttributes(renderer, new ElementRef(input), document);
    const control = new FormControl('abc');
    const focusSpy = jasmine.createSpy('focus');
    const blurSpy = jasmine.createSpy('blur');
    const changeSpy = jasmine.createSpy('change');

    dir.field = {
      name: 'title',
      formControl: control,
      focus: focusSpy,
      blur: blurSpy,
      change: changeSpy,
    };
    const focusEv = new Event('focus');
    const blurEv = new Event('blur');
    const changeEv = new Event('change');

    dir.onFocus(focusEv);
    dir.onBlur(blurEv);
    dir.onChange(changeEv);

    expect(focusSpy).toHaveBeenCalledWith(dir.field, focusEv);
    expect(blurSpy).toHaveBeenCalledWith(dir.field, blurEv);
    expect(changeSpy).toHaveBeenCalledWith(dir.field, 'abc');
    expect(control.dirty).toBe(true);
  });

  it('translates placeholder i18n keys via TranslateService instead of overwriting with raw keys', () => {
    const input = document.createElement('input');
    // Simulate MatInput setting the translated placeholder first during CD
    input.setAttribute('placeholder', 'Enter MFA code');

    const { renderer, attrs } = createMockRenderer();
    let dict: Record<string, string> = {
      'LOGIN.MFA_CODE_PLACEHOLDER': 'Enter MFA code',
    };
    const instantSpy = jasmine.createSpy('instant').and.callFake((key: string) => dict[key] ?? key);
    const translate: TranslateService = Object.assign(Object.create(TranslateService.prototype), {
      instant: instantSpy,
    });

    const dir = new FormAttributes(renderer, new ElementRef(input), document, translate);
    dir.field = {
      placeholder: 'LOGIN.MFA_CODE_PLACEHOLDER',
    };

    dir.ngDoCheck();
    expect(instantSpy).toHaveBeenCalledWith('LOGIN.MFA_CODE_PLACEHOLDER');
    expect(attrs.get('placeholder')).toBe('Enter MFA code');
    expect(input.getAttribute('placeholder')).toBe('Enter MFA code');

    // Language switch updates the translated placeholder on subsequent CD cycles
    dict = {
      'LOGIN.MFA_CODE_PLACEHOLDER': '请输入动态验证码',
    };
    dir.ngDoCheck();
    expect(input.getAttribute('placeholder')).toBe('请输入动态验证码');

    // Clearing placeholder to empty string removes the attribute without calling instant('')
    instantSpy.calls.reset();
    dir.field.placeholder = '';
    dir.ngDoCheck();
    expect(instantSpy).not.toHaveBeenCalled();
    expect(input.hasAttribute('placeholder')).toBe(false);
  });
});

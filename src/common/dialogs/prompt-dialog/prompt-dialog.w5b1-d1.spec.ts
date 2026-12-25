/**
 * @fileoverview Regression tests for PromptDialogComponent template validation and Enter-key handling (T3_ts_dui-S03-01).
 * @zh PromptDialogComponent 模板校验、Enter 键提交与错误文案回归测试（T3_ts_dui-S03-01）。
 */

import { Component, Pipe, PipeTransform } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { BehaviorSubject, Subject } from 'rxjs';
import { DotosConfigService, ThemeService } from '@dotos1/dui/theme';
import {
  duiDialogActionsDirective,
  duiDialogComponent,
  duiDialogContentDirective,
  duiDialogTitleDirective,
} from '../dialog.component';
import { PromptDialogComponent } from './prompt-dialog.component';

@Pipe({ name: 'translate', standalone: false })
class MockTranslatePipe implements PipeTransform {
  transform(value: string): string {
    return value;
  }
}

describe('PromptDialogComponent template validation & Enter handling (T3_ts_dui-S03-01)', () => {
  let dialogRefCloseSpy: jasmine.Spy;
  let themeServiceStub: {
    formType: BehaviorSubject<string>;
    changeTheme: jasmine.Spy;
    loadTheme: jasmine.Spy;
  };

  beforeEach(async () => {
    dialogRefCloseSpy = jasmine.createSpy('close');
    themeServiceStub = {
      formType: new BehaviorSubject<string>('outline'),
      changeTheme: jasmine.createSpy('changeTheme'),
      loadTheme: jasmine.createSpy('loadTheme'),
    };

    await TestBed.configureTestingModule({
      imports: [
        NoopAnimationsModule,
        FormsModule,
        ReactiveFormsModule,
        MatDialogModule,
        MatFormFieldModule,
        MatInputModule,
        MatButtonModule,
      ],
      declarations: [
        PromptDialogComponent,
        duiDialogComponent,
        duiDialogTitleDirective,
        duiDialogContentDirective,
        duiDialogActionsDirective,
        MockTranslatePipe,
      ],
      providers: [
        { provide: MatDialogRef, useValue: { close: dialogRefCloseSpy } },
        { provide: ThemeService, useValue: themeServiceStub },
        { provide: DotosConfigService, useValue: { config: new Subject() } },
      ],
    }).compileComponents();
  });

  it('blocks Enter submission when formControl is invalid and calls accept() only once when valid', () => {
    const fixture = TestBed.createComponent(PromptDialogComponent);
    const comp = fixture.componentInstance;
    comp.name = 'username';
    comp.required = true;
    comp.minlength = 3;
    comp.maxlength = 5;
    fixture.detectChanges();

    const inputEl = fixture.nativeElement.querySelector('input') as HTMLInputElement;

    // Invalid empty value -> pressing Enter must NOT submit
    const invalidEnter = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
    inputEl.dispatchEvent(invalidEnter);
    fixture.detectChanges();
    expect(comp.formControl.valid).toBe(false);
    expect(dialogRefCloseSpy).not.toHaveBeenCalled();

    // Valid value -> pressing Enter submits ONCE
    inputEl.value = 'abcd';
    inputEl.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(comp.formControl.valid).toBe(true);

    const validEnter = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
    inputEl.dispatchEvent(validEnter);
    fixture.detectChanges();
    expect(dialogRefCloseSpy).toHaveBeenCalledTimes(1);
    expect(dialogRefCloseSpy).toHaveBeenCalledWith('abcd');
  });

  it('enforces maxlength (not overwritten by max), numeric max, optional required=false, and renders minlength/maxlength mat-error messages', () => {
    const fixture = TestBed.createComponent(PromptDialogComponent);
    const comp = fixture.componentInstance;
    comp.name = 'code';
    comp.required = false;
    comp.minlength = 3;
    comp.maxlength = 5;
    comp.max = 100;
    comp.minLengthText = 'TOO_SHORT';
    comp.maxLengthText = 'TOO_LONG';
    fixture.detectChanges();

    const inputEl = fixture.nativeElement.querySelector('input') as HTMLInputElement;

    // required=false allows empty input
    expect(comp.formControl.valid).toBe(true);

    // Check DOM attributes: maxlength stays 5 and max is bound to 100
    expect(inputEl.getAttribute('maxlength')).toBe('5');
    expect(inputEl.getAttribute('max')).toBe('100');

    // Too short -> triggers lowercase 'minlength' error and displays minLengthText
    comp.formControl.setValue('ab');
    comp.formControl.markAsTouched();
    fixture.detectChanges();
    expect(comp.formControl.hasError('minlength')).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('TOO_SHORT');

    // Too long -> triggers lowercase 'maxlength' error and displays maxLengthText
    comp.formControl.setValue('abcdef');
    comp.formControl.markAsTouched();
    fixture.detectChanges();
    expect(comp.formControl.hasError('maxlength')).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('TOO_LONG');

    // Numeric max attribute is bound independently of maxlength when dataType='number'
    comp.dataType = 'number';
    comp.minlength = 0;
    comp.maxlength = 12;
    comp.max = 50;
    fixture.detectChanges();
    expect(inputEl.type).toBe('number');
    expect(inputEl.getAttribute('max')).toBe('50');
    expect(inputEl.getAttribute('maxlength')).toBe('12');
  });
});

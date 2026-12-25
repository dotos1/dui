/**
 * @fileoverview Regression tests for Wave 5D dui-u3 S14-08: TextFieldComponent takeUntil unsubscribe & subclass OptionsService provider isolation.
 * @zh Wave 5D dui-u3 S14-08 回归测试：验证 `TextFieldComponent` 销毁时通过 `takeUntil` 立即退订远程选项流，且子类 `TextAreaComponent`/`DisplayFieldComponent`/`ArrayInputComponent` 拥有各自独立的 `OptionsService`。
 */

import { HttpClient } from '@angular/common/http';
import { ChangeDetectorRef, ElementRef } from '@angular/core';
import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { TranslateService } from '@dotos1/dui/translator';
import { BehaviorSubject } from 'rxjs';
import { ArrayInputComponent } from '../array-input/array-input.component';
import { DisplayFieldComponent } from './displayfield.component';
import { OptionsResult, OptionsService } from './options.service';
import { TextAreaComponent } from './textarea.component';
import { TextFieldComponent } from './textfield.component';

class StubOptionsService extends OptionsService {
  readonly subject = new BehaviorSubject<OptionsResult>(null);
  lastParams: Record<string, unknown> | null = null;

  constructor() {
    super({} as Partial<HttpClient> as HttpClient);
    this.options = this.subject.asObservable();
  }

  override getOptions(_url: string, _method: string, params: Record<string, unknown>): void {
    this.lastParams = params;
  }
}

describe('TextFieldComponent remote subscription & subclass OptionsService isolation (W5D dui-u3 S14-08)', () => {
  it('positive & negative: 远程模式存活时接收匹配响应，ngOnDestroy 后立即从 BehaviorSubject 退订且不再触发检测', fakeAsync(() => {
    const host = document.createElement('div');
    const input = document.createElement('input');
    host.appendChild(input);

    const translate = { instant: (k: string) => k } as Partial<TranslateService> as TranslateService;
    const optionService = new StubOptionsService();
    let detectCount = 0;
    const cdr: Partial<ChangeDetectorRef> = {
      detectChanges(): void {
        detectCount++;
      },
      markForCheck(): void {},
    };

    const comp = new TextFieldComponent(new ElementRef(host), translate, optionService, cdr as ChangeDetectorRef);
    const control = new FormControl('');
    comp.field = {
      name: 'customer',
      remote: true,
      formControl: control,
      params: { tenant: 't1' },
      dataSource: { url: '/api/options', method: 'POST' },
    };

    comp.ngOnInit();
    expect(optionService.subject.observed).toBe(true);

    // 经真实防抖管道发起远程查询，记录本次发送的 params 引用
    control.setValue('al');
    tick(800);
    expect(optionService.lastParams).not.toBeNull();

    // 存活期间发送匹配 params 的远程选项响应，应正常更新 filteredOptions
    const sentParams = optionService.lastParams;
    optionService.subject.next({
      options: ['alpha', 'beta'],
      params: sentParams,
      error: null,
    });
    let resolved: string[] = [];
    const sub = comp.filteredOptions.subscribe((vals: string[]) => {
      resolved = vals;
    });
    sub.unsubscribe();
    expect(resolved).toEqual(['alpha', 'beta']);
    const detectBeforeDestroy = detectCount;

    // 销毁后应立刻从 BehaviorSubject 退订（无需等待下一次 emit）
    comp.ngOnDestroy();
    expect(optionService.subject.observed).toBe(false);

    // 后续再次发射不应回调已销毁组件
    optionService.subject.next({
      options: ['leaked'],
      params: sentParams,
      error: null,
    });
    expect(detectCount).toBe(detectBeforeDestroy);
  }));

  it('negative: TextAreaComponent、DisplayFieldComponent 与 ArrayInputComponent 均在组件级提供独立 OptionsService 实例，不共享模块单例', () => {
    const translateStub = { instant: (k: string) => k } as Partial<TranslateService> as TranslateService;
    const httpStub = {} as Partial<HttpClient> as HttpClient;

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      declarations: [TextFieldComponent, TextAreaComponent, DisplayFieldComponent, ArrayInputComponent],
      providers: [
        OptionsService,
        { provide: TranslateService, useValue: translateStub },
        { provide: HttpClient, useValue: httpStub },
      ],
    })
      .overrideTemplate(TextFieldComponent, '')
      .overrideTemplate(TextAreaComponent, '')
      .overrideTemplate(DisplayFieldComponent, '')
      .overrideTemplate(ArrayInputComponent, '');

    const rootOptionsService = TestBed.inject(OptionsService);

    const ta1 = TestBed.createComponent(TextAreaComponent);
    const ta2 = TestBed.createComponent(TextAreaComponent);
    const df1 = TestBed.createComponent(DisplayFieldComponent);
    const df2 = TestBed.createComponent(DisplayFieldComponent);
    const ai1 = TestBed.createComponent(ArrayInputComponent);
    const ai2 = TestBed.createComponent(ArrayInputComponent);

    const ta1Svc = ta1.debugElement.injector.get(OptionsService);
    const ta2Svc = ta2.debugElement.injector.get(OptionsService);
    const df1Svc = df1.debugElement.injector.get(OptionsService);
    const df2Svc = df2.debugElement.injector.get(OptionsService);
    const ai1Svc = ai1.debugElement.injector.get(OptionsService);
    const ai2Svc = ai2.debugElement.injector.get(OptionsService);

    const allInstances = [rootOptionsService, ta1Svc, ta2Svc, df1Svc, df2Svc, ai1Svc, ai2Svc];
    const uniqueInstances = new Set<OptionsService>(allInstances);

    expect(uniqueInstances.size).toBe(allInstances.length);

    ta1.destroy();
    ta2.destroy();
    df1.destroy();
    df2.destroy();
    ai1.destroy();
    ai2.destroy();
  });
});

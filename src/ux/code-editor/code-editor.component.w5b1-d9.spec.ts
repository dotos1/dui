/**
 * @fileoverview Regression tests for Wave 5B-1 Batch D9 items T3_ts_dui-S19-04, S19-05, S19-06 (ExtCodeEditorComponent).
 * @zh Wave 5B-1 Batch D9 `T3_ts_dui-S19-04`、`S19-05`、`S19-06` 回归测试：CVA 契约、registerLanguage 重建与释放、Monaco 加载失败恢复。
 */

import { ElementRef, NgZone } from '@angular/core';
import { ExtCodeEditorComponent } from './code-editor.component';
import { MONACO_AMD_LOADER_KEY, ensureMonacoAmdLoader } from './monaco-amd-loader';

interface MockDisposable {
  dispose: jasmine.Spy;
}

interface MockMonacoEditor {
  getValue: jasmine.Spy;
  setValue: jasmine.Spy;
  dispose: jasmine.Spy;
  layout: jasmine.Spy;
  updateOptions: jasmine.Spy;
  getModel: jasmine.Spy;
  onDidBlurEditorWidget: jasmine.Spy;
  triggerUserEdit: (nextVal: string) => void;
  triggerBlur: () => void;
  disposed: boolean;
}

function createMockEditor(initialValue: string): MockMonacoEditor {
  let currentValue: string = initialValue;
  let changeListeners: Array<() => void> = [];
  let blurListeners: Array<() => void> = [];
  const editor: MockMonacoEditor = {
    disposed: false,
    getValue: jasmine.createSpy('getValue').and.callFake(() => {
      if (editor.disposed) {
        throw new Error('Editor has been disposed');
      }
      return currentValue;
    }),
    setValue: jasmine.createSpy('setValue').and.callFake((val: string) => {
      if (editor.disposed) {
        throw new Error('Editor has been disposed');
      }
      if (typeof val !== 'string') {
        throw new TypeError('Monaco setValue requires a string');
      }
      currentValue = val;
      // Real Monaco synchronously triggers onDidChangeContent inside setValue
      changeListeners.forEach(cb => cb());
    }),
    dispose: jasmine.createSpy('dispose').and.callFake(() => {
      editor.disposed = true;
      changeListeners = [];
      blurListeners = [];
    }),
    layout: jasmine.createSpy('layout').and.callFake(() => {
      if (editor.disposed) {
        throw new Error('Editor has been disposed');
      }
    }),
    updateOptions: jasmine.createSpy('updateOptions').and.callFake(() => {
      if (editor.disposed) {
        throw new Error('Editor has been disposed');
      }
    }),
    getModel: jasmine.createSpy('getModel').and.callFake(() => ({
      onDidChangeContent: (cb: () => void): MockDisposable => {
        changeListeners.push(cb);
        return {
          dispose: jasmine.createSpy('disposeContent').and.callFake(() => {
            changeListeners = changeListeners.filter(l => l !== cb);
          }),
        };
      },
    })),
    onDidBlurEditorWidget: jasmine.createSpy('onDidBlurEditorWidget').and.callFake((cb: () => void): MockDisposable => {
      blurListeners.push(cb);
      return {
        dispose: jasmine.createSpy('disposeBlur').and.callFake(() => {
          blurListeners = blurListeners.filter(l => l !== cb);
        }),
      };
    }),
    triggerUserEdit: (nextVal: string): void => {
      currentValue = nextVal;
      changeListeners.forEach(cb => cb());
    },
    triggerBlur: (): void => {
      blurListeners.forEach(cb => cb());
    },
  };
  return editor;
}

describe('ExtCodeEditorComponent CVA, registerLanguage, and loader recovery (S19-04, S19-05, S19-06)', () => {
  const originalMonaco = Reflect.get(globalThis, 'monaco');
  let createdEditors: MockMonacoEditor[] = [];
  let monarchDisposables: MockDisposable[] = [];
  let completionDisposables: MockDisposable[] = [];
  let mockZone: NgZone;

  function installMockMonaco(): void {
    createdEditors = [];
    monarchDisposables = [];
    completionDisposables = [];
    const mockMonaco = {
      editor: {
        create: jasmine.createSpy('editor.create').and.callFake((_el: HTMLElement, opts: { value?: string }) => {
          const ed = createMockEditor(opts.value ?? '');
          createdEditors.push(ed);
          return ed;
        }),
        defineTheme: jasmine.createSpy('editor.defineTheme'),
      },
      languages: {
        register: jasmine.createSpy('languages.register'),
        setMonarchTokensProvider: jasmine.createSpy('languages.setMonarchTokensProvider').and.callFake(() => {
          const d: MockDisposable = { dispose: jasmine.createSpy('disposeMonarch') };
          monarchDisposables.push(d);
          return d;
        }),
        registerCompletionItemProvider: jasmine.createSpy('languages.registerCompletionItemProvider').and.callFake(() => {
          const d: MockDisposable = { dispose: jasmine.createSpy('disposeCompletion') };
          completionDisposables.push(d);
          return d;
        }),
        CompletionItemKind: { Keyword: 17 },
      },
    };
    Reflect.set(globalThis, 'monaco', mockMonaco);
    Reflect.set(window, 'monaco', mockMonaco);
  }

  function createComponent(): ExtCodeEditorComponent {
    const comp = new ExtCodeEditorComponent(mockZone);
    comp._editorContainer = new ElementRef(document.createElement('div'));
    comp.ngOnInit();
    return comp;
  }

  beforeEach(() => {
    mockZone = new NgZone({ enableLongStackTrace: false });
    Reflect.deleteProperty(globalThis, MONACO_AMD_LOADER_KEY);
    Reflect.deleteProperty(globalThis, 'monaco');
    Reflect.deleteProperty(window, 'monaco');
  });

  afterEach(() => {
    Reflect.deleteProperty(globalThis, MONACO_AMD_LOADER_KEY);
    if (originalMonaco === undefined) {
      Reflect.deleteProperty(globalThis, 'monaco');
      Reflect.deleteProperty(window, 'monaco');
    } else {
      Reflect.set(globalThis, 'monaco', originalMonaco);
      Reflect.set(window, 'monaco', originalMonaco);
    }
  });

  it('recovers singleton loader state after failure so subsequent editor instances initialize (T3_ts_dui-S19-06)', async () => {
    const errSpy = spyOn(console, 'error').and.stub();
    // Simulate a failed loader promise stored under MONACO_AMD_LOADER_KEY
    const rejectedLoader = Promise.reject(new Error('network failure'));
    rejectedLoader.catch(() => undefined);
    Reflect.set(globalThis, MONACO_AMD_LOADER_KEY, rejectedLoader);

    const firstComp = createComponent();
    firstComp.ngAfterViewInit();
    let caughtError: unknown = null;
    try {
      await firstComp.waitForMonaco();
    } catch (err: unknown) {
      caughtError = err;
    }
    expect(caughtError instanceof Error).toBe(true);
    expect((caughtError as Error).message).toBe('network failure');
    expect(Reflect.get(globalThis, MONACO_AMD_LOADER_KEY)).toBeUndefined();
    expect(errSpy).toHaveBeenCalled();
    firstComp.ngOnDestroy();

    // 第二关：loader.js 有了，但 editor.main 下载失败，网络恢复后新编辑器要能重试成功
    // 与 Monaco 自带加载器一致：失败的模块会被记住，不 reset 就一直报错；reset 连配置一起清掉
    let config: unknown = { paths: { vs: './assets/monaco/min/vs' }, 'vs/nls': { availableLanguages: { '*': 'zh-cn' } } };
    const original = config;
    let remembered = false;
    let online = false;
    const req = Object.assign(
      (_deps: string[], cb: () => void, errback?: (e: unknown) => void): void => {
        if (!online || remembered) {
          remembered = true;
          errback?.(new Error('load failed'));
          return;
        }
        installMockMonaco();
        cb();
      },
      {
        config: (c: unknown): void => { config = c; },
        getConfig: (): unknown => config,
        reset: (): void => { remembered = false; config = undefined; },
      },
    );
    Reflect.set(globalThis, MONACO_AMD_LOADER_KEY, Promise.resolve(req));

    const first = createComponent();
    first.ngAfterViewInit();
    await first.waitForMonaco().then(() => fail('should reject'), () => undefined);
    first.ngOnDestroy();
    expect(config).toBe(original);

    online = true;
    const second = createComponent();
    second.ngAfterViewInit();
    await second.waitForMonaco();
    expect(createdEditors.length).toBe(1);
    second.ngOnDestroy();
  });

  it('a failed load never drops a newer retry already registered under the shared key', async () => {
    let rejectOld: (e: unknown) => void = () => undefined;
    const old = new Promise<never>((_resolve, reject) => { rejectOld = reject; });
    Reflect.set(globalThis, MONACO_AMD_LOADER_KEY, old);
    const waiting = ensureMonacoAmdLoader();
    const retry = new Promise<never>(() => undefined);
    Reflect.set(globalThis, MONACO_AMD_LOADER_KEY, retry);
    rejectOld(new Error('old failed'));
    await waiting.then(() => fail('should reject'), () => undefined);
    expect(Reflect.get(globalThis, MONACO_AMD_LOADER_KEY)).toBe(retry);
  });

  it('upholds ControlValueAccessor contract: no echo on writeValue, safe null reset, single user edit & blur onTouched (T3_ts_dui-S19-04)', async () => {
    installMockMonaco();
    const comp = createComponent();
    // Default onTouched must be a callable no-op returning undefined (not returning a function)
    expect(comp.onTouched()).toBeUndefined();

    comp.ngAfterViewInit();
    await comp.waitForMonaco();
    const editor = createdEditors[0];

    const onChangeCva = jasmine.createSpy('onChangeCva');
    const onTouchedCva = jasmine.createSpy('onTouchedCva');
    const onChangeOutput = jasmine.createSpy('onChangeOutput');
    const onEditorValueChangeOutput = jasmine.createSpy('onEditorValueChangeOutput');
    comp.registerOnChange(onChangeCva);
    comp.registerOnTouched(onTouchedCva);
    comp.onChange.subscribe(onChangeOutput);
    comp.onEditorValueChange.subscribe(onEditorValueChangeOutput);

    // Programmatic writeValue must update Monaco without firing CVA onChange or event emitters
    comp.writeValue('const a = 1;');
    expect(editor.setValue).toHaveBeenCalledWith('const a = 1;');
    expect(comp.value).toBe('const a = 1;');
    expect(onChangeCva).not.toHaveBeenCalled();
    expect(onChangeOutput).not.toHaveBeenCalled();
    expect(onEditorValueChangeOutput).not.toHaveBeenCalled();

    // form.reset() passes null / undefined -> must normalize to '' without throwing
    expect(() => comp.writeValue(null)).not.toThrow();
    expect(editor.setValue.calls.mostRecent()?.args).toEqual(['']);
    expect(comp.value).toBe('');
    expect(() => comp.writeValue(undefined)).not.toThrow();
    expect(onChangeCva).not.toHaveBeenCalled();

    // Real user edit fires CVA propagateChange and outputs exactly once
    editor.triggerUserEdit('const b = 2;');
    expect(comp.value).toBe('const b = 2;');
    expect(onChangeCva).toHaveBeenCalledTimes(1);
    expect(onChangeCva).toHaveBeenCalledWith('const b = 2;');
    expect(onChangeOutput).toHaveBeenCalledTimes(1);
    expect(onEditorValueChangeOutput).toHaveBeenCalledTimes(1);

    // Editor blur fires registered onTouched callback
    editor.triggerBlur();
    expect(onTouchedCva).toHaveBeenCalledTimes(1);

    comp.ngOnDestroy();
  });

  it('recreates live editor in registerLanguage, tolerates invalid regex rules, and disposes monarch tokens provider on destroy (T3_ts_dui-S19-05)', async () => {
    installMockMonaco();
    const comp = createComponent();
    comp.ngAfterViewInit();
    await comp.waitForMonaco();

    const firstEditor = createdEditors[0];
    comp.writeValue('SELECT * FROM t;');

    comp.registerLanguage({
      id: 'custom-sql',
      monarchTokensProvider: [
        ['/SELECT|FROM/i', 'keyword'],
        ['[unclosed-regex', 'invalid'],
      ],
      customTheme: {
        id: 'custom-sql-theme',
        theme: { base: 'vs', inherit: true, rules: [] },
      },
      completionItemProvider: [
        { label: 'SELECT', kind: 'monaco.languages.CompletionItemKind.Keyword' },
      ],
    });

    // Old editor disposed, new live editor created preserving value and event bindings
    expect(firstEditor.disposed).toBe(true);
    expect(createdEditors.length).toBe(2);
    const recreatedEditor = createdEditors[1];
    expect(recreatedEditor.disposed).toBe(false);
    expect(recreatedEditor.getValue()).toBe('SELECT * FROM t;');
    expect(() => comp.layout()).not.toThrow();

    // Rebound listeners work on the recreated editor
    const onChangeCva = jasmine.createSpy('onChangeCva');
    const onTouchedCva = jasmine.createSpy('onTouchedCva');
    comp.registerOnChange(onChangeCva);
    comp.registerOnTouched(onTouchedCva);
    recreatedEditor.triggerUserEdit('SELECT 1;');
    recreatedEditor.triggerBlur();
    expect(onChangeCva).toHaveBeenCalledWith('SELECT 1;');
    expect(onTouchedCva).toHaveBeenCalledTimes(1);

    // ngOnDestroy disposes BOTH monarch tokens provider and completion item provider
    expect(monarchDisposables.length).toBe(1);
    expect(completionDisposables.length).toBe(1);
    comp.ngOnDestroy();
    expect(monarchDisposables[0].dispose).toHaveBeenCalledTimes(1);
    expect(completionDisposables[0].dispose).toHaveBeenCalledTimes(1);
    expect(recreatedEditor.disposed).toBe(true);
  });
});

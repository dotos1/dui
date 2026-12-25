import { fakeAsync, tick } from '@angular/core/testing';
import { MetaService } from './meta/meta.service';
import { LocalStorageService } from './storage/local-storage.service';
import { TextFieldComponent } from '../form/field/textfield.component';
import { ToggleHeaderComponent } from '../form/toggle-select/toggle-header.component';
import { matPalette } from '../theme/mat-palette';
import { darkPrimaryText } from '../theme/constants';
import { Palette } from '../theme/interfaces';

function call(proto: object, name: string, self: object, ...args: unknown[]): unknown {
  return Reflect.apply(Reflect.get(proto, name), self, args);
}

describe('Wave6 core/form/theme 加固', () => {
  it('没有 og:locale 标签时设置 og:locale:alternate 不抛错', () => {
    const updateLocales = jasmine.createSpy('updateLocales');
    const self = { meta: { updateTag: jasmine.createSpy('updateTag'), getTag: () => null }, isMetaTagSet: {}, updateLocales };
    call(MetaService.prototype, 'updateTag', self, 'og:locale:alternate', 'en-US');
    expect(updateLocales).toHaveBeenCalledWith('', 'en-US');
  });

  it('LocalStorageService：拿不到 storage 时 length 为 0', () => {
    const self = { webStorage: undefined, prefix: 'ls.' };
    expect(call(LocalStorageService.prototype, 'length', self)).toBe(0);
  });

  it('LocalStorageService：序列化失败返回 false 并上报错误', () => {
    const service = new LocalStorageService({ prefix: 'w6' });
    const errors: string[] = [];
    service.errors$.subscribe((e) => errors.push(e));
    const cyclic: Record<string, unknown> = {};
    cyclic['self'] = cyclic;
    expect(service.set('k', cyclic)).toBe(false);
    expect(errors.length).toBe(1);
    expect(service.set('k', { a: 1 })).toBe(true);
    expect(service.get('k')).toEqual({ a: 1 });
    service.remove('k');
  });

  it('TextFieldComponent 销毁后不再执行回填定时器', fakeAsync(() => {
    const detectChanges = jasmine.createSpy('detectChanges');
    const input = { value: '' };
    const create = () => Object.assign(Object.create(TextFieldComponent.prototype) as TextFieldComponent, {
      field: { formControl: { value: { text: 'abc' } } },
      changeDetector: { detectChanges },
      _elementRef: { nativeElement: { children: [input] } },
      _onDestroy: { next: () => undefined, complete: () => undefined },
      stateChanges: { complete: () => undefined },
    });
    const destroyed = create();
    destroyed.ngAfterViewInit();
    destroyed.ngOnDestroy();
    tick(300);
    expect(input.value).toBe('');
    expect(detectChanges).toHaveBeenCalledTimes(1);

    create().ngAfterViewInit();
    tick(300);
    expect(input.value).toBe('abc');
  }));

  it('开关组隐藏（没有 offsetParent）时 scrollToToggleOptionValue 不抛错', () => {
    const self = {
      buttonToggleGroup: { selected: { value: 1, _buttonElement: { nativeElement: { offsetParent: null } } } },
      options: [{ value: 1 }],
      toggleGroupContainer: { nativeElement: { offsetWidth: 0 } },
      toggleGroup: { nativeElement: { scrollWidth: 0 } },
    };
    expect(() => call(ToggleHeaderComponent.prototype, 'scrollToToggleOptionValue', self)).not.toThrow();
  });

  it('matPalette 接受不带 contrast 的调色板', () => {
    const palette = matPalette({ 100: '#111', 500: '#555', 700: '#777' } as Palette);
    expect((palette as unknown as Record<string, unknown>)['default-contrast']).toBe(darkPrimaryText);
    const withContrast = matPalette({ 500: '#555', contrast: { 500: 'white' } } as Palette);
    expect((withContrast as unknown as Record<string, unknown>)['default-contrast']).toBe('white');
  });
});

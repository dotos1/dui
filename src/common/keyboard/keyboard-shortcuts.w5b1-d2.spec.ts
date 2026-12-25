/**
 * @fileoverview Wave 5B-1 Batch D2 regression tests for `KeyboardShortcutsComponent` and `KeyboardShortcutsDirective` (T3_ts_dui-S06-05, T3_ts_dui-S06-06).
 * @zh Wave 5B-1 Batch D2 回归测试：`KeyboardShortcutsComponent` 与 `KeyboardShortcutsDirective`（定时器泄漏、销毁后幽灵快捷键及 disabled 绕过）。
 */

import { ElementRef, SimpleChange } from '@angular/core';
import { KeyboardShortcutsComponent } from './keyboard-shortcuts.component';
import { KeyboardShortcutsDirective } from './keyboard-shortcuts.directive';
import { KeyboardShortcutsService } from './keyboard-shortcuts.service';
import { Shortcut, ShortcutInput } from './keyboard-shortcuts.interfaces';

function flushMacrotasks(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 20));
}

describe('KeyboardShortcutsComponent & KeyboardShortcutsDirective (W5B1-D2: S06-05 & S06-06)', () => {
  let service: KeyboardShortcutsService;

  beforeEach(() => {
    service = new KeyboardShortcutsService(document);
  });

  afterEach(() => {
    service.ngOnDestroy();
  });

  describe('S06-05: KeyboardShortcutsComponent timer tracking & lifecycle cleanup', () => {
    it('negative: destroying before setTimeout fires leaves zero ghost shortcuts in service', async () => {
      const cmp = new KeyboardShortcutsComponent(service);
      const list: ShortcutInput[] = [{ key: 'ctrl + k', command: jasmine.createSpy('cmd') }];
      cmp.shortcuts = list;
      cmp.ngOnChanges({ shortcuts: new SimpleChange(undefined, list, true) });

      cmp.ngOnDestroy();
      await flushMacrotasks();

      expect(service.shortcuts.length).toBe(0);
    });

    it('negative: setting disabled=true before setTimeout fires cancels pending registration', async () => {
      const cmp = new KeyboardShortcutsComponent(service);
      const list: ShortcutInput[] = [{ key: 'ctrl + s', command: jasmine.createSpy('cmd') }];
      cmp.shortcuts = list;
      cmp.ngOnChanges({ shortcuts: new SimpleChange(undefined, list, true) });
      cmp.disabled = true;

      await flushMacrotasks();

      expect(service.shortcuts.length).toBe(0);
      cmp.ngOnDestroy();
    });

    it('negative: rapid same-tick ngOnChanges updates do not leak the earlier shortcut batch', async () => {
      const cmp = new KeyboardShortcutsComponent(service);
      const batchA: ShortcutInput[] = [{ key: 'ctrl + a', command: jasmine.createSpy('cmdA') }];
      const batchB: ShortcutInput[] = [{ key: 'ctrl + b', command: jasmine.createSpy('cmdB') }];

      cmp.shortcuts = batchA;
      cmp.ngOnChanges({ shortcuts: new SimpleChange(undefined, batchA, true) });
      cmp.shortcuts = batchB;
      cmp.ngOnChanges({ shortcuts: new SimpleChange(batchA, batchB, false) });

      await flushMacrotasks();

      expect(service.shortcuts.length).toBe(1);
      expect(service.shortcuts[0].key).toEqual(['ctrl + b']);

      cmp.ngOnDestroy();
      expect(service.shortcuts.length).toBe(0);
    });

    it('positive: normal registration works, toggles with disabled, and unregisters cleanly on destroy', async () => {
      const cmp = new KeyboardShortcutsComponent(service);
      const list: ShortcutInput[] = [{ key: 'ctrl + j', command: jasmine.createSpy('cmd') }];
      cmp.shortcuts = list;
      cmp.ngOnChanges({ shortcuts: new SimpleChange(undefined, list, true) });

      await flushMacrotasks();
      expect(service.shortcuts.length).toBe(1);

      cmp.disabled = true;
      expect(service.shortcuts.length).toBe(0);

      cmp.disabled = false;
      expect(service.shortcuts.length).toBe(1);

      cmp.ngOnDestroy();
      expect(service.shortcuts.length).toBe(0);
    });
  });

  describe('S06-06: KeyboardShortcutsDirective disabled guard & timer leak fix', () => {
    it('negative: initial [disabled]="true" prevents ngOnChanges from registering shortcuts', async () => {
      const host = document.createElement('div');
      const dir = new KeyboardShortcutsDirective(service, new ElementRef(host));
      const list: Shortcut[] = [{ key: 'ctrl + d', command: jasmine.createSpy('cmd') }];

      dir.ngKeyboardShortcuts = list;
      dir.disabled = true;
      dir.ngOnChanges({
        ngKeyboardShortcuts: new SimpleChange(undefined, list, true),
        disabled: new SimpleChange(undefined, true, true),
      });

      await flushMacrotasks();
      expect(service.shortcuts.length).toBe(0);
      dir.ngOnDestroy();
    });

    it('negative: initial [disabled]="false" does NOT double-register or leak first registration batch', async () => {
      const host = document.createElement('div');
      const dir = new KeyboardShortcutsDirective(service, new ElementRef(host));
      const list: Shortcut[] = [{ key: 'ctrl + e', command: jasmine.createSpy('cmd') }];

      dir.ngKeyboardShortcuts = list;
      dir.disabled = false;
      dir.ngOnChanges({
        ngKeyboardShortcuts: new SimpleChange(undefined, list, true),
        disabled: new SimpleChange(undefined, false, true),
      });

      await flushMacrotasks();
      // Must be registered exactly ONCE (previously registered twice and leaked first batch!)
      expect(service.shortcuts.length).toBe(1);
      expect(service.shortcuts[0].target).toBe(host);

      dir.ngOnDestroy();
      expect(service.shortcuts.length).toBe(0);
    });

    it('negative: destroying or re-disabling before setTimeout fires cancels registration and leaks zero host DOM refs', async () => {
      const host = document.createElement('div');
      const dir = new KeyboardShortcutsDirective(service, new ElementRef(host));
      const list: Shortcut[] = [{ key: 'ctrl + f', command: jasmine.createSpy('cmd') }];

      dir.ngKeyboardShortcuts = list;
      dir.disabled = true;
      dir.ngOnChanges({ ngKeyboardShortcuts: new SimpleChange(undefined, list, true) });

      // Flip disabled false -> true within same tick
      dir.disabled = false;
      dir.disabled = true;
      await flushMacrotasks();
      expect(service.shortcuts.length).toBe(0);

      // Flip disabled false then destroy before timer runs
      dir.disabled = false;
      dir.ngOnDestroy();
      await flushMacrotasks();
      expect(service.shortcuts.length).toBe(0);
    });

    it('positive: toggling disabled from true to false re-registers host-scoped shortcuts and destroy removes them', async () => {
      const host = document.createElement('div');
      const dir = new KeyboardShortcutsDirective(service, new ElementRef(host));
      const list: Shortcut[] = [{ key: 'ctrl + g', command: jasmine.createSpy('cmd') }];

      dir.ngKeyboardShortcuts = list;
      dir.disabled = true;
      dir.ngOnChanges({ ngKeyboardShortcuts: new SimpleChange(undefined, list, true) });
      expect(service.shortcuts.length).toBe(0);

      // Re-enable at runtime (only disabled changes)
      dir.disabled = false;
      dir.ngOnChanges({ disabled: new SimpleChange(true, false, false) });
      await flushMacrotasks();

      expect(service.shortcuts.length).toBe(1);
      expect(service.shortcuts[0].target).toBe(host);

      dir.ngOnDestroy();
      expect(service.shortcuts.length).toBe(0);
    });
  });
});

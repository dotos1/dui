/**
 * @fileoverview Regression tests for Wave 5B-1 Batch D9 item T3_ts_dui-S20-02 (CommandPaletteService.removeGroups).
 * @zh Wave 5B-1 Batch D9 `T3_ts_dui-S20-02` 回归测试：CommandPaletteService.removeGroups 批量删除与空数组处理。
 */

import { CommandPaletteService } from './command-palette.service';
import { CommandPaletteGroupStorageService } from './services/command-palette-group-storage.service';
import { CommandPaletteShortcutsService } from './services/command-palette-shortcuts.service';
import { CommandItemGroup } from './model/command-item-group';

describe('CommandPaletteService.removeGroups (T3_ts_dui-S20-02)', () => {
  let storage: CommandPaletteGroupStorageService;
  let service: CommandPaletteService;
  const initialGroups: CommandItemGroup[] = [
    { title: 'Navigation', items: [{ text: 'Home' }] },
    { title: 'Actions', items: [{ text: 'Create' }] },
    { title: 'Settings', items: [{ text: 'Preferences' }] },
  ];

  beforeEach(() => {
    storage = new CommandPaletteGroupStorageService();
    const shortcutsMock: CommandPaletteShortcutsService =
      jasmine.createSpyObj<CommandPaletteShortcutsService>('CommandPaletteShortcutsService', ['listen', 'destroy']);
    service = new CommandPaletteService(shortcutsMock, storage);
    service.addGroups(initialGroups);
  });

  it('removes a single named group while keeping remaining groups', () => {
    service.removeGroups(['Actions']);
    expect(storage.get().map(g => g.title)).toEqual(['Navigation', 'Settings']);
  });

  it('removes multiple named groups in a single batch call', () => {
    service.removeGroups(['Navigation', 'Settings']);
    expect(storage.get().map(g => g.title)).toEqual(['Actions']);
  });

  it('preserves all groups when called with an empty array', () => {
    service.removeGroups([]);
    expect(storage.get().map(g => g.title)).toEqual(['Navigation', 'Actions', 'Settings']);
  });

  it('preserves all groups when none of the requested group names exist', () => {
    service.removeGroups(['UnknownA', 'UnknownB']);
    expect(storage.get().map(g => g.title)).toEqual(['Navigation', 'Actions', 'Settings']);
  });
});

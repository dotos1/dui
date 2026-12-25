/**
 * @fileoverview Regression tests for Wave 5B-1 Batch D9 item T3_ts_dui-S20-01 (CommandPaletteContentComponent flat index).
 * @zh Wave 5B-1 Batch D9 `T3_ts_dui-S20-01` 回归测试：多分组命令面板展平全局索引、点击回调与高亮绑定。
 */

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { CommandPaletteContentComponent } from './command-palette-content.component';
import { CommandItemGroup } from '../model/command-item-group';

describe('CommandPaletteContentComponent multi-group flat indexing (T3_ts_dui-S20-01)', () => {
  let fixture: ComponentFixture<CommandPaletteContentComponent>;
  let component: CommandPaletteContentComponent;

  const multiGroups: CommandItemGroup[] = [
    {
      title: 'Group 0',
      items: [
        { text: 'G0-Item0' },
        { text: 'G0-Item1' },
        { text: 'G0-Item2' },
      ],
    },
    {
      title: 'Group 1',
      items: [
        { text: 'G1-Item0' },
        { text: 'G1-Item1' },
      ],
    },
    {
      title: 'Empty Group',
      items: [],
    },
    {
      title: 'Group 3',
      items: [
        { text: 'G3-Item0' },
        { text: 'G3-Item1' },
      ],
    },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CommonModule],
      declarations: [CommandPaletteContentComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(CommandPaletteContentComponent);
    component = fixture.componentInstance;
    (fixture.nativeElement as HTMLElement).scroll = () => undefined;
    component.groups = multiGroups;
    component.selectedItemIndex = 0;
    fixture.detectChanges();
  });

  it('emits true flattened global indices on click and mouseenter across all groups without index collision', () => {
    const clicked: number[] = [];
    const visited: number[] = [];
    component.itemClicked$.subscribe((idx: number) => clicked.push(idx));
    component.itemVisited$.subscribe((idx: number) => visited.push(idx));

    const items: NodeListOf<HTMLAnchorElement> = fixture.nativeElement.querySelectorAll('.command-palette__content-item');
    expect(items.length).toBe(7);

    // Group 0 item 1 -> flat index 1
    items[1].click();
    // Group 1 item 0 -> flat index 3 (previously collided at 0 + 1 = 1)
    items[3].click();
    // Group 3 item 1 (after an empty group) -> flat index 6
    items[6].click();

    expect(clicked).toEqual([1, 3, 6]);

    // Hover Group 1 item 1 -> flat index 4
    items[4].dispatchEvent(new MouseEvent('mouseenter'));
    expect(visited).toEqual([4]);
  });

  it('highlights only the single matching flattened item when selectedItemIndex is set', () => {
    fixture.componentRef.setInput('selectedItemIndex', 1);
    fixture.detectChanges();

    const selectedForIdx1: NodeListOf<HTMLElement> = fixture.nativeElement.querySelectorAll('.command-palette__content-item--selected');
    expect(selectedForIdx1.length).toBe(1);
    expect(selectedForIdx1[0].textContent?.trim()).toBe('G0-Item1');

    fixture.componentRef.setInput('selectedItemIndex', 3);
    fixture.detectChanges();

    const selectedForIdx3: NodeListOf<HTMLElement> = fixture.nativeElement.querySelectorAll('.command-palette__content-item--selected');
    expect(selectedForIdx3.length).toBe(1);
    expect(selectedForIdx3[0].textContent?.trim()).toBe('G1-Item0');
  });

  it('renders empty state when groups array is empty', () => {
    fixture.componentRef.setInput('groups', []);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.command-palette__content-item').length).toBe(0);
    expect(fixture.nativeElement.textContent).toContain('No search results');
  });
});

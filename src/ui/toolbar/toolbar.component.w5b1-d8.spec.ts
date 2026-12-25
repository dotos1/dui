/**
 * @fileoverview Regression tests for DuiToolbarComponent addSeparator/addSpacer (Wave 5B-1 Batch D8: T3_ts_dui-S19-03).
 * @zh DuiToolbarComponent.addSeparator/addSpacer 回归单测（Wave 5B-1 Batch D8: T3_ts_dui-S19-03）。
 */

import { TestBed } from '@angular/core/testing';
import { Dui } from '@dotos1/dui/core';
import { DuiToolbarComponent, Separator, Spacer } from './toolbar.component';
import { DuiToolbarModule } from './toolbar.module';

describe('DuiToolbarComponent addSeparator & addSpacer (W5B1-D8: T3_ts_dui-S19-03)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [DuiToolbarModule],
    });
  });

  it('negative: unregistered legacy xtypes "separator" and "spacer" are rejected by Dui.create', () => {
    const fixture = TestBed.createComponent(DuiToolbarComponent);
    const toolbar = fixture.componentInstance;
    expect(() => Dui.create({ xtype: 'separator' }, toolbar)).toThrow('separator not exits in factory');
    expect(() => Dui.create({ xtype: 'spacer' }, toolbar)).toThrow('spacer not exits in factory');
    fixture.destroy();
  });

  it('positive: addSeparator() and addSpacer() create registered divider/tbspacer components without throwing', () => {
    const fixture = TestBed.createComponent(DuiToolbarComponent);
    const toolbar = fixture.componentInstance;
    fixture.detectChanges();

    const separator = toolbar.addSeparator();
    expect(separator).toBeInstanceOf(Separator);
    expect((separator as Separator).vertical).toBe(true);

    const spacer = toolbar.addSpacer();
    expect(spacer).toBeInstanceOf(Spacer);
    expect(spacer.config?.width).toBe(2);

    expect(toolbar.items.getCount()).toBe(2);
    fixture.destroy();
  });
});

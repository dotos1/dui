/**
 * @fileoverview Regression tests for ExpansionPanel.ngOnChanges config init and Accordion multi mode (W5B1-D3 / T3_ts_dui-S08-06).
 * @zh ExpansionPanel.ngOnChanges 触发 config 初始化与手风琴 multi 多展开模式回归测试（W5B1-D3 / T3_ts_dui-S08-06）。
 */

import { UniqueSelectionDispatcher } from '@angular/cdk/collections';
import { ChangeDetectorRef, ElementRef, Injector, Renderer2, SimpleChange, SimpleChanges } from '@angular/core';
import { MixedCollection } from '@dotos1/dui/core/cache';
import { Accordion } from './accordion';
import { ExpansionPanel } from './expansion-panel';

function fakeDetectRef(): ChangeDetectorRef {
  return jasmine.createSpyObj<ChangeDetectorRef>('ChangeDetectorRef', ['detectChanges', 'markForCheck', 'detach', 'reattach']);
}

function makePanel(dispatcher: UniqueSelectionDispatcher): ExpansionPanel {
  const injector = Injector.create({ providers: [] });
  return new ExpansionPanel(injector, fakeDetectRef(), dispatcher);
}

function makeAccordion(multi: boolean, panels: ExpansionPanel[]): Accordion {
  const renderer = jasmine.createSpyObj<Renderer2>('Renderer2', ['setStyle', 'addClass', 'removeClass']);
  const injector = Injector.create({ providers: [] });
  const accordion = new Accordion(new ElementRef(document.createElement('div')), renderer, injector, fakeDetectRef());
  accordion.multi = multi;
  const items = new MixedCollection<ExpansionPanel>();
  panels.forEach((p) => items.add(p));
  accordion.items = items;
  return accordion;
}

describe('ExpansionPanel (W5B1-D3 / T3_ts_dui-S08-06)', () => {
  it('ngOnChanges calls super.ngOnChanges to initialize config while still emitting _inputChanges', () => {
    const dispatcher = new UniqueSelectionDispatcher();
    const panel = makePanel(dispatcher);
    const seenChanges: SimpleChanges[] = [];
    panel._inputChanges.subscribe((c: SimpleChanges) => seenChanges.push(c));

    panel.config = { label: 'Section A', expanded: true };
    const changes: SimpleChanges = {
      config: new SimpleChange(undefined, panel.config, true),
      hideToggle: new SimpleChange(false, true, false)
    };
    panel.ngOnChanges(changes);

    expect(panel.label).toBe('Section A');
    expect(panel.expanded).toBe(true);
    expect(seenChanges.length).toBe(1);
    expect(seenChanges[0]).toBe(changes);

    panel.ngOnDestroy();
  });

  it('keeps sibling panels expanded when Accordion.multi is true', () => {
    const dispatcher = new UniqueSelectionDispatcher();
    const panel1 = makePanel(dispatcher);
    const panel2 = makePanel(dispatcher);
    const accordion = makeAccordion(true, [panel1, panel2]);

    panel1.ownerCt = accordion;
    panel2.ownerCt = accordion;
    panel1.init({});
    panel2.init({});

    panel1.expanded = true;
    panel2.expanded = true;

    expect(panel1.expanded).toBe(true);
    expect(panel2.expanded).toBe(true);

    panel1.ngOnDestroy();
    panel2.ngOnDestroy();
  });

  it('collapses sibling panels when Accordion.multi is false', () => {
    const dispatcher = new UniqueSelectionDispatcher();
    const panel1 = makePanel(dispatcher);
    const panel2 = makePanel(dispatcher);
    const accordion = makeAccordion(false, [panel1, panel2]);

    panel1.ownerCt = accordion;
    panel2.ownerCt = accordion;
    panel1.init({});
    panel2.init({});

    panel1.expanded = true;
    expect(panel1.expanded).toBe(true);

    panel2.expanded = true;
    expect(panel1.expanded).toBe(false);
    expect(panel2.expanded).toBe(true);

    panel1.ngOnDestroy();
    panel2.ngOnDestroy();
  });
});

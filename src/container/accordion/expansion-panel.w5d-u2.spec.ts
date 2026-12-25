/**
 * @fileoverview Regression tests for ExpansionPanelBase.ngOnDestroy super cleanup and repeated init dispatcher deduplication (W5D-U2 / T3_ts_dui-S08-05).
 * @zh ExpansionPanelBase.ngOnDestroy 调用 super.ngOnDestroy 与重复 init 不泄漏 UniqueSelectionDispatcher 监听回归测试（W5D-U2 / T3_ts_dui-S08-05）。
 */

import { UniqueSelectionDispatcher } from '@angular/cdk/collections';
import { ChangeDetectorRef, ElementRef, Injector, Renderer2 } from '@angular/core';
import { MixedCollection } from '@dotos1/dui/core/cache';
import { Accordion } from './accordion';
import { ExpansionPanel, ExpansionPanelBase } from './expansion-panel';

function fakeDetectRef(): jasmine.SpyObj<ChangeDetectorRef> {
  return jasmine.createSpyObj<ChangeDetectorRef>('ChangeDetectorRef', ['detectChanges', 'markForCheck', 'detach', 'reattach']);
}

function makeAccordion(multi: boolean, panels: ExpansionPanelBase[]): Accordion {
  const renderer = jasmine.createSpyObj<Renderer2>('Renderer2', ['setStyle', 'addClass', 'removeClass']);
  const injector = Injector.create({ providers: [] });
  const accordion = new Accordion(new ElementRef(document.createElement('div')), renderer, injector, fakeDetectRef());
  accordion.multi = multi;
  const items = new MixedCollection<ExpansionPanelBase>();
  panels.forEach((p: ExpansionPanelBase) => items.add(p));
  accordion.items = items;
  return accordion;
}

describe('ExpansionPanelBase / ExpansionPanel lifecycle (W5D-U2 / T3_ts_dui-S08-05)', () => {
  it('calls super.ngOnDestroy() on destroy: detaches ChangeDetectorRef, triggers onDestroy, destroys modelObserver, and emits destroyed', () => {
    const dispatcher = new UniqueSelectionDispatcher();
    const detectRef = fakeDetectRef();
    const injector = Injector.create({ providers: [] });
    const panel = new ExpansionPanel(injector, detectRef, dispatcher);

    let destroyedEmitted = 0;
    let onDestroyEventFired = 0;
    let inputChangesCompleted = false;

    panel.destroyed.subscribe(() => { destroyedEmitted += 1; });
    panel.on('onDestroy', () => { onDestroyEventFired += 1; });
    panel._inputChanges.subscribe({ complete: () => { inputChangesCompleted = true; } });
    const onDestroyHookSpy = spyOn(panel, 'onDestroy').and.callThrough();
    const destroySpy = spyOn(panel, 'destroy').and.callThrough();

    panel.init({});
    panel.ngOnDestroy();

    expect(destroyedEmitted).toBe(1);
    expect(onDestroyEventFired).toBe(1);
    expect(detectRef.detach).toHaveBeenCalledTimes(1);
    expect(onDestroyHookSpy).toHaveBeenCalledTimes(1);
    expect(destroySpy).toHaveBeenCalledTimes(1);
    expect(inputChangesCompleted).toBe(true);
  });

  it('unregisters previous UniqueSelectionDispatcher listener on repeated init() and stops reacting after ngOnDestroy()', () => {
    const dispatcher = new UniqueSelectionDispatcher();
    const listenSpy = spyOn(dispatcher, 'listen').and.callThrough();
    const injector = Injector.create({ providers: [] });
    const panel1 = new ExpansionPanelBase(fakeDetectRef(), injector, dispatcher);
    const panel2 = new ExpansionPanelBase(fakeDetectRef(), injector, dispatcher);
    const accordion = makeAccordion(false, [panel1, panel2]);
    panel1.ownerCt = accordion;
    panel2.ownerCt = accordion;

    // Repeated init() on panel1 must clean up prior dispatcher subscriptions
    panel1.init({});
    panel1.init({});
    panel1.init({});
    expect(listenSpy).toHaveBeenCalledTimes(3);

    panel1.expanded = true;
    let collapseCount = 0;
    panel1.closed.subscribe(() => { collapseCount += 1; });

    // Notify from sibling panel2: panel1 collapses exactly once
    dispatcher.notify(panel2.id, accordion.id);
    expect(panel1.expanded).toBe(false);
    expect(collapseCount).toBe(1);

    // Re-expand panel1, then destroy -> dispatcher listener is unregistered; notifying again must not collapse panel1
    panel1.expanded = true;
    panel1.ngOnDestroy();
    // Double ngOnDestroy must remain safe/idempotent
    expect(() => panel1.ngOnDestroy()).not.toThrow();

    dispatcher.notify(panel2.id, accordion.id);
    expect(panel1.expanded).toBe(true);
    expect(collapseCount).toBe(1);

    panel2.ngOnDestroy();
  });
});

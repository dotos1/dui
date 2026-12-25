/**
 * @fileoverview Regression tests for DuiCardComponent re-init cleanup, null-safe _addButton, and unmounted button ComponentRef destruction (W5D-U2 / T3_ts_dui-S08-16).
 * @zh DuiCardComponent 重复 init 清理主内容区、_addButton 空安全与未挂载按钮组件销毁回归测试（W5D-U2 / T3_ts_dui-S08-16）。
 */

import { ChangeDetectorRef, ComponentRef, Injector, ViewContainerRef, ViewRef } from '@angular/core';
import { ComponentBase, DuiConfig } from '@dotos1/dui/core';
import { TranslateService } from '@dotos1/dui/translator';
import { DuiCardComponent, DuiCardButton } from './card.component';

interface MockChildBundle {
  comp: ComponentBase;
  refDestroySpy: jasmine.Spy;
  destroySpy: jasmine.Spy;
  hostView: ViewRef;
}

function fakeDetectRef(): jasmine.SpyObj<ChangeDetectorRef> {
  return jasmine.createSpyObj<ChangeDetectorRef>('ChangeDetectorRef', ['detectChanges', 'markForCheck', 'detach', 'reattach']);
}

function makeMockComponent(id: string): MockChildBundle {
  const comp = new ComponentBase(fakeDetectRef());
  comp.id = id;
  const hostView = jasmine.createSpyObj<ViewRef>('ViewRef', ['destroy']);
  const ref = jasmine.createSpyObj<ComponentRef<ComponentBase>>('ComponentRef', ['destroy'], { hostView });
  comp.reference = ref;
  const destroySpy = spyOn(comp, 'destroy').and.callThrough();
  return { comp, refDestroySpy: ref.destroy, destroySpy, hostView };
}

function makeMockViewContainer(): { vc: jasmine.SpyObj<ViewContainerRef>; views: ViewRef[] } {
  const views: ViewRef[] = [];
  const vc = jasmine.createSpyObj<ViewContainerRef>('ViewContainerRef', ['insert', 'clear', 'indexOf']);
  Object.defineProperty(vc, 'length', { get: () => views.length });
  vc.insert.and.callFake((v: ViewRef, idx?: number) => {
    views.splice(idx ?? views.length, 0, v);
    return v;
  });
  vc.clear.and.callFake(() => {
    views.length = 0;
  });
  vc.indexOf.and.callFake((v: ViewRef) => views.indexOf(v));
  return { vc, views };
}

describe('DuiCardComponent (W5D-U2 / T3_ts_dui-S08-16)', () => {
  function createCard(): DuiCardComponent {
    const injector = Injector.create({ providers: [] });
    const translate = Object.create(TranslateService.prototype) as TranslateService;
    return new DuiCardComponent(injector, fakeDetectRef(), translate);
  }

  it('destroys previous items and clears viewContainer when init() is called repeatedly with new config', () => {
    const card = createCard();
    const { vc, views } = makeMockViewContainer();
    card.viewContainer = vc;

    const firstChild = makeMockComponent('item-1');
    const secondChild = makeMockComponent('item-2');

    card.init({ items: [firstChild.comp] });
    expect(views).toEqual([firstChild.hostView]);
    expect(card.items.getCount()).toBe(1);
    expect(card.items.get('item-1')).toBe(firstChild.comp);

    // Re-initialize with new items: old item must be destroyed and viewContainer cleared before mounting new item
    card.init({ items: [secondChild.comp] });
    expect(firstChild.destroySpy).toHaveBeenCalledTimes(1);
    expect(vc.clear).toHaveBeenCalled();
    expect(views).toEqual([secondChild.hostView]);
    expect(card.items.getCount()).toBe(1);
    expect(card.items.get('item-1')).toBeUndefined();
    expect(card.items.get('item-2')).toBe(secondChild.comp);
  });

  it('skips null/undefined result from lookupButton without throwing TypeError', () => {
    const card = createCard();
    spyOn(card, 'lookupButton').and.returnValue(null);

    const invalidBtn: DuiConfig = { xtype: 'non-existent-widget' };
    expect(() => card.addButton(invalidBtn)).not.toThrow();
    expect(card.getButtons().length).toBe(0);
  });

  it('destroys unmounted button ComponentRefs on beforeDestroy(), onDestroy(), and re-init()', () => {
    const card = createCard();
    // Leave actionbar/lefttopbar undefined to simulate *ngIf=false unrendered toolbar containers
    const created: MockChildBundle[] = [];
    spyOn(card, 'lookupButton').and.callFake((cfg: DuiCardButton) => {
      const id = typeof cfg === 'string' ? cfg : String(cfg['id'] ?? `btn-${created.length}`);
      const bundle = makeMockComponent(id);
      created.push(bundle);
      return bundle.comp;
    });

    card.addButton({ xtype: 'button', id: 'b1' });
    card.addLeftTopButton({ xtype: 'button', id: 'b2' });
    expect(created.length).toBe(2);
    expect(created[0].refDestroySpy).not.toHaveBeenCalled();
    expect(created[1].refDestroySpy).not.toHaveBeenCalled();

    // beforeDestroy() must destroy both unmounted button ComponentRefs
    card.beforeDestroy();
    expect(created[0].refDestroySpy).toHaveBeenCalledTimes(1);
    expect(created[0].destroySpy).toHaveBeenCalledTimes(1);
    expect(created[1].refDestroySpy).toHaveBeenCalledTimes(1);
    expect(created[1].destroySpy).toHaveBeenCalledTimes(1);

    // Mounted button (container defined) must NOT be destroyed via _unmountedButtons on re-init
    const { vc, views } = makeMockViewContainer();
    card.actionbar = vc;
    card.addButton({ xtype: 'button', id: 'mounted' });
    expect(views.length).toBe(1);

    // Add another unmounted button (righttopbar undefined), then destroy via Angular ngOnDestroy() -> onDestroy()
    card.addRightTopButton({ xtype: 'button', id: 'b3' });
    card.ngOnDestroy();
    expect(created[2].refDestroySpy).not.toHaveBeenCalled();
    expect(created[3].refDestroySpy).toHaveBeenCalledTimes(1);
    expect(created[3].destroySpy).toHaveBeenCalledTimes(1);

    // Calling beforeDestroy again after ngOnDestroy is idempotent (no double destroy)
    card.beforeDestroy();
    expect(created[3].refDestroySpy).toHaveBeenCalledTimes(1);
  });

  it('destroys previously unmounted buttons when init() runs again', () => {
    const card = createCard();
    const created: MockChildBundle[] = [];
    spyOn(card, 'lookupButton').and.callFake(() => {
      const bundle = makeMockComponent(`b-${created.length}`);
      created.push(bundle);
      return bundle.comp;
    });

    card.addButton({ xtype: 'button' });
    expect(created.length).toBe(1);
    expect(created[0].refDestroySpy).not.toHaveBeenCalled();

    card.init({ title: 'Reloaded' });
    expect(created[0].refDestroySpy).toHaveBeenCalledTimes(1);
    expect(created[0].destroySpy).toHaveBeenCalledTimes(1);
  });
});

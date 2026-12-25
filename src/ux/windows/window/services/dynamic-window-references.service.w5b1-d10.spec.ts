import { TestBed } from '@angular/core/testing';
import { ɵDynamicWindowRefModel } from '../classes';
import { ɵWindowReferencesState } from '../states';
import { ɵDynamicWindowActivityService } from './dynamic-window-activity.service';
import { ɵDynamicWindowReferencesService } from './dynamic-window-references.service';
import { ɵDynamicWindowRefOrderingService } from './dynamic-window-ref-ordering.service';
import { ɵDynamicWindowsDefaultCoordinatesService } from './dynamic-windows-coordinates.service';
import { Subject } from 'rxjs';

function fakeWindow(id: string) {
  const isHidden$ = new Subject<boolean>();
  const isActive$ = new Subject<boolean>();
  const afterClosed$ = new Subject<unknown>();
  const ref = {
    id, isHidden: false, isHidden$, isActive$, afterClosed$,
    init: () => undefined,
    setOrderIndex: () => undefined,
    makeActive: jasmine.createSpy('makeActive').and.callFake(() => isActive$.next(true)),
  };
  return { ref, model: ref as Partial<ɵDynamicWindowRefModel> as ɵDynamicWindowRefModel };
}

describe('ɵDynamicWindowReferencesService subscriptions (W5B1-D10, S23-01 / S23-02 companions)', () => {
  it('drops every subscription of a closed window and activates the next highest one', () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: ɵDynamicWindowActivityService, useValue: { makeAllInactiveExceptSpecificId: () => undefined } },
        { provide: ɵDynamicWindowsDefaultCoordinatesService, useValue: { applyIfSpecificAbsent: () => undefined } },
      ],
    });
    const service = TestBed.inject(ɵDynamicWindowReferencesService);
    const ordering = TestBed.inject(ɵDynamicWindowRefOrderingService);
    const a = fakeWindow('a');
    const b = fakeWindow('b');
    for (const w of [a, b]) {
      w.ref.afterClosed$.subscribe(() => service.remove(w.model));
      service.register(w.model, {});
      w.ref.isActive$.next(true);
    }
    expect(ordering.getHighestOpened()).toBe(b.model);

    b.ref.afterClosed$.next(undefined);

    expect(a.ref.makeActive).toHaveBeenCalledTimes(1);
    expect(b.ref.isActive$.observed).toBe(false);
    expect(b.ref.isHidden$.observed).toBe(false);
    b.ref.isActive$.next(true);
    expect(ordering.getHighestOpened()).toBe(a.model);
    expect(TestBed.inject(ɵWindowReferencesState).data).toEqual([a.model]);
  });
});

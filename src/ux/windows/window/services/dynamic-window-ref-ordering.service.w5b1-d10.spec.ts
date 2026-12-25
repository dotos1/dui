import { ɵDynamicWindowRefModel } from '../classes';
import { ɵWindowReferencesState } from '../states';
import { ɵDynamicWindowRefOrderingService } from './dynamic-window-ref-ordering.service';

describe('ɵDynamicWindowRefOrderingService (W5B1-D10 / T3_ts_dui-S23-02)', () => {
  let state: ɵWindowReferencesState;
  let orderingService: ɵDynamicWindowRefOrderingService;

  beforeEach(() => {
    state = new ɵWindowReferencesState();
    orderingService = new ɵDynamicWindowRefOrderingService(state);
  });

  it('negative: moveToTop ignores removed/ghost window IDs so closing windows cannot pollute ordering', () => {
    const win1 = new ɵDynamicWindowRefModel();
    const win2 = new ɵDynamicWindowRefModel();
    state.add(win1);
    state.add(win2);
    orderingService.moveToTop(win1.id);
    orderingService.moveToTop(win2.id);

    // Simulate win2 beginning close: removed from ordering & state while DOM stays alive 300ms
    orderingService.remove(win2.id);
    state.remove(win2);

    // Clicking closing win2 triggers moveToTop(win2.id)
    orderingService.moveToTop(win2.id);

    expect(orderingService.getIndex(win2.id)).toBe(-1);
    expect(() => orderingService.getHighestOpened()).not.toThrow();
    expect(orderingService.getHighestOpened()).toBe(win1);
  });

  it('negative: getHighestOpened purges dangling IDs without throwing TypeError and returns next opened window or null', () => {
    const win1 = new ɵDynamicWindowRefModel();
    const win2 = new ɵDynamicWindowRefModel();
    state.add(win1);
    state.add(win2);
    orderingService.moveToTop(win1.id);
    orderingService.moveToTop(win2.id);

    // Remove win2 from state directly, leaving a dangling ID in windowOrderIds
    state.remove(win2);

    expect(() => orderingService.getHighestOpened()).not.toThrow();
    expect(orderingService.getHighestOpened()).toBe(win1);
    expect(orderingService.getIndex(win2.id)).toBe(-1);

    // Remove win1 from state as well -> returns null safely
    state.remove(win1);
    expect(orderingService.getHighestOpened()).toBeNull();
    expect(orderingService.getIndex(win1.id)).toBe(-1);
  });

  it('positive: tracks z-order and skips hidden windows when finding highest opened window', () => {
    const win1 = new ɵDynamicWindowRefModel();
    const win2 = new ɵDynamicWindowRefModel();
    const win3 = new ɵDynamicWindowRefModel();
    state.add(win1);
    state.add(win2);
    state.add(win3);

    orderingService.moveToTop(win1.id);
    orderingService.moveToTop(win2.id);
    orderingService.moveToTop(win3.id);
    expect(orderingService.getHighestOpened()).toBe(win3);

    // Hide top window -> win2 becomes highest opened
    win3.hide();
    expect(orderingService.getHighestOpened()).toBe(win2);

    // Bring win1 to top -> win1 becomes highest opened
    orderingService.moveToTop(win1.id);
    expect(orderingService.getHighestOpened()).toBe(win1);
    expect(orderingService.getIndex(win1.id)).toBe(2);
  });
});

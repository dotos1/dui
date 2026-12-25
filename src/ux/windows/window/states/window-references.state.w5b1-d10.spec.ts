import { ɵDynamicWindowRefModel } from '../classes';
import { ɵWindowReferencesState } from './window-references.state';

describe('ɵWindowReferencesState (W5B1-D10 / T3_ts_dui-S23-01)', () => {
  let state: ɵWindowReferencesState;

  beforeEach(() => {
    state = new ɵWindowReferencesState();
  });

  it('negative: duplicate remove() does not splice unrelated trailing active window', () => {
    const winA = new ɵDynamicWindowRefModel();
    const winB = new ɵDynamicWindowRefModel();
    const winC = new ɵDynamicWindowRefModel();
    state.add(winA);
    state.add(winB);
    state.add(winC);

    const snapshotBeforeRemove = state.data;
    const emissions: ɵDynamicWindowRefModel[][] = [];
    const sub = state.data$.subscribe((list) => emissions.push(list));

    // First close/remove removes winA
    state.remove(winA);
    expect(state.data).toEqual([winB, winC]);
    expect(state.getById(winA.id)).toBeUndefined();
    expect(state.getById(winC.id)).toBe(winC);
    // Previous array snapshot must NOT be mutated in place
    expect(snapshotBeforeRemove).toEqual([winA, winB, winC]);

    // Second close/remove during 300ms delay must be a no-op (NOT splice(-1, 1) on winC!)
    const emissionCountBeforeDuplicate = emissions.length;
    state.remove(winA);

    expect(state.data).toEqual([winB, winC]);
    expect(state.getById(winB.id)).toBe(winB);
    expect(state.getById(winC.id)).toBe(winC);
    expect(emissions.length).toBe(emissionCountBeforeDuplicate);
    sub.unsubscribe();
  });

  it('negative: removing an unregistered window does not affect registered windows', () => {
    const active = new ɵDynamicWindowRefModel();
    const stranger = new ɵDynamicWindowRefModel();
    state.add(active);

    state.remove(stranger);

    expect(state.data).toEqual([active]);
    expect(state.getById(active.id)).toBe(active);
  });

  it('positive: add, getById, remove, and data$ stream track window lifecycle accurately', () => {
    const win1 = new ɵDynamicWindowRefModel();
    const win2 = new ɵDynamicWindowRefModel();
    const seenCounts: number[] = [];
    const sub = state.data$.subscribe((list) => seenCounts.push(list.length));

    state.add(win1);
    state.add(win2);
    expect(state.getById(win1.id)).toBe(win1);
    expect(state.getById(win2.id)).toBe(win2);
    expect(state.data).toEqual([win1, win2]);

    state.remove(win1);
    expect(state.getById(win1.id)).toBeUndefined();
    expect(state.getById(win2.id)).toBe(win2);
    expect(state.data).toEqual([win2]);
    expect(seenCounts).toEqual([0, 1, 2, 1]);
    sub.unsubscribe();
  });
});

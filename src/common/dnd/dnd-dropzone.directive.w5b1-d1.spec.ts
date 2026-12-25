/**
 * @fileoverview Regression tests for DndDropzoneDirective.onDrop honoring dndEffectAllowed (T3_ts_dui-S03-02).
 * @zh DndDropzoneDirective.onDrop 尊重 dndEffectAllowed 参数回归测试（T3_ts_dui-S03-02）。
 */

import { ElementRef, NgZone, Renderer2 } from '@angular/core';
import { DndDropEvent, DndDropzoneDirective } from './dnd-dropzone.directive';
import { dndState, endDrag, startDrag } from './dnd-state';
import { CUSTOM_MIME_TYPE } from './dnd-utils';

function createMockDragEvent(effectAllowed: DataTransfer['effectAllowed'], payload: unknown): DragEvent {
  const store = new Map<string, string>();
  store.set(CUSTOM_MIME_TYPE, JSON.stringify({ data: payload, type: 'item' }));
  const dataTransfer: Pick<DataTransfer, 'effectAllowed' | 'dropEffect' | 'types' | 'getData' | 'setData'> = {
    effectAllowed,
    dropEffect: 'none',
    types: [CUSTOM_MIME_TYPE],
    getData: (mime: string) => store.get(mime) ?? '',
    setData: (mime: string, val: string) => {
      store.set(mime, val);
    },
  };

  const ev = new Event('drop', { cancelable: true, bubbles: true }) as DragEvent;
  Object.defineProperty(ev, 'dataTransfer', { value: dataTransfer, configurable: true });
  return ev;
}

describe('DndDropzoneDirective.onDrop effectAllowed enforcement (T3_ts_dui-S03-02)', () => {
  let directive: DndDropzoneDirective;
  let hostEl: HTMLDivElement;

  beforeEach(() => {
    hostEl = document.createElement('div');
    const ngZone = new NgZone({ enableLongStackTrace: false });
    const renderer: Renderer2 = Object.assign(Object.create(Renderer2.prototype), {
      addClass: jasmine.createSpy('addClass'),
      removeClass: jasmine.createSpy('removeClass'),
      appendChild: jasmine.createSpy('appendChild'),
      insertBefore: jasmine.createSpy('insertBefore'),
    });
    directive = new DndDropzoneDirective(ngZone, new ElementRef(hostEl), renderer);
  });

  afterEach(() => {
    endDrag();
  });

  it('emits dropEffect="copy" and preserves dndState.dropEffect="copy" when source allows copyMove/all and dropzone only allows copy', () => {
    directive.dndEffectAllowed = 'copy';
    const emitted: DndDropEvent[] = [];
    directive.dndDrop.subscribe((e: DndDropEvent) => emitted.push(e));

    const startEv = createMockDragEvent('copyMove', { id: 1 });
    startDrag(startEv, 'copyMove', 'item');

    const dropEv = createMockDragEvent('copyMove', { id: 1 });
    directive.onDrop(dropEv);

    expect(emitted.length).toBe(1);
    expect(emitted[0].dropEffect).toBe('copy');
    expect(dndState.dropEffect).toBe('copy');
    expect(dropEv.dataTransfer!.dropEffect).toBe('copy');
  });

  it('blocks drop (emits nothing and sets dropEffect="none") when dropzone allows none or incompatible effect', () => {
    directive.dndEffectAllowed = 'copy';
    const emitted: DndDropEvent[] = [];
    directive.dndDrop.subscribe((e: DndDropEvent) => emitted.push(e));

    const startEv = createMockDragEvent('move', { id: 2 });
    startDrag(startEv, 'move', 'item');

    const dropEv = createMockDragEvent('move', { id: 2 });
    directive.onDrop(dropEv);

    expect(emitted.length).toBe(0);
    expect(dndState.dropEffect).toBe('none');
    expect(dropEv.dataTransfer!.dropEffect).toBe('none');
  });

  it('continues to allow move drops when both source and dropzone permit move', () => {
    directive.dndEffectAllowed = 'all';
    const emitted: DndDropEvent[] = [];
    directive.dndDrop.subscribe((e: DndDropEvent) => emitted.push(e));

    const startEv = createMockDragEvent('copyMove', { id: 3 });
    startDrag(startEv, 'copyMove', 'item');

    const dropEv = createMockDragEvent('copyMove', { id: 3 });
    directive.onDrop(dropEv);

    expect(emitted.length).toBe(1);
    expect(emitted[0].dropEffect).toBe('move');
    expect(dndState.dropEffect).toBe('move');
  });
});

/**
 * @fileoverview Regression tests for SelectContainerComponent NgZone isolation and drag-select behavior (T3_ts_dui-S03-04).
 * @zh SelectContainerComponent NgZone 隔离与拖拽框选行为回归测试（T3_ts_dui-S03-04）。
 */

import { Component, NgZone } from '@angular/core';
import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { DragToSelectModule } from './drag-to-select.module';

@Component({
  template: `
    <dts-select-container
      [(selectedItems)]="selected"
      (selectionStarted)="startedCount = startedCount + 1"
      (selectionEnded)="endedItems = $event"
    >
      <div class="item" [dtsSelectItem]="'A'">A</div>
      <div class="item" [dtsSelectItem]="'B'">B</div>
    </dts-select-container>
  `,
  standalone: false,
})
class DragSelectHostComponent {
  selected: unknown[] = [];
  startedCount = 0;
  endedItems: unknown[] | null = null;
}

function mockRect(el: HTMLElement, rect: { left: number; top: number; width: number; height: number }): void {
  Object.defineProperty(el, 'getBoundingClientRect', {
    configurable: true,
    value: () => ({
      left: rect.left,
      top: rect.top,
      right: rect.left + rect.width,
      bottom: rect.top + rect.height,
      width: rect.width,
      height: rect.height,
      x: rect.left,
      y: rect.top,
      toJSON: () => ({}),
    }),
  });
}

describe('SelectContainerComponent NgZone performance & drag-select (T3_ts_dui-S03-04)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DragToSelectModule.forRoot()],
      declarations: [DragSelectHostComponent],
    }).compileComponents();
  });

  it('does NOT attach a permanent window mousemove listener or enter NgZone on idle mousemove/keydown', () => {
    const addListenerSpy = spyOn(window, 'addEventListener').and.callThrough();
    const fixture = TestBed.createComponent(DragSelectHostComponent);
    const ngZone = TestBed.inject(NgZone);
    fixture.detectChanges();

    // No window mousemove listener should be registered while idle (not dragging)
    const mousemoveCalls = addListenerSpy.calls.allArgs().filter((args) => args[0] === 'mousemove');
    expect(mousemoveCalls.length).toBe(0);

    // Idle mousemove, mouseup, and keydown events must NOT trigger Angular zone microtask/CD cycles
    let zoneEntries = 0;
    const sub = ngZone.onMicrotaskEmpty.subscribe(() => {
      zoneEntries++;
    });

    ngZone.runOutsideAngular(() => {
      for (let i = 0; i < 10; i++) {
        window.dispatchEvent(new MouseEvent('mousemove', { clientX: 10 + i, clientY: 10 + i }));
      }
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyA', key: 'a' }));
      window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyA', key: 'a' }));
      window.dispatchEvent(new MouseEvent('mouseup', { clientX: 20, clientY: 20 }));
    });

    expect(zoneEntries).toBe(0);

    sub.unsubscribe();
    fixture.destroy();
  });

  it('still selects items during drag selection, emits lifecycle outputs, and removes window mousemove listener on mouseup', fakeAsync(() => {
    const addListenerSpy = spyOn(window, 'addEventListener').and.callThrough();
    const removeListenerSpy = spyOn(window, 'removeEventListener').and.callThrough();

    const fixture = TestBed.createComponent(DragSelectHostComponent);
    fixture.detectChanges();

    const containerEl = fixture.nativeElement.querySelector('dts-select-container') as HTMLElement;
    const selectBoxEl = fixture.nativeElement.querySelector('.dts-select-box') as HTMLElement;
    const itemEls = fixture.nativeElement.querySelectorAll('.item') as NodeListOf<HTMLElement>;

    mockRect(containerEl, { left: 0, top: 0, width: 300, height: 300 });
    mockRect(itemEls[0], { left: 10, top: 10, width: 50, height: 50 });
    mockRect(itemEls[1], { left: 150, top: 150, width: 50, height: 50 });
    mockRect(selectBoxEl, { left: 0, top: 0, width: 80, height: 80 });

    // Trigger recalculation of cached bounding rects
    window.dispatchEvent(new Event('resize'));
    tick(50);

    // Start drag inside container
    containerEl.dispatchEvent(new MouseEvent('mousedown', { button: 0, clientX: 5, clientY: 5, bubbles: true }));
    expect(fixture.componentInstance.startedCount).toBe(1);

    const addedMouseMove = addListenerSpy.calls.allArgs().filter((args) => args[0] === 'mousemove').length;
    expect(addedMouseMove).toBe(1);

    // Drag across item A
    window.dispatchEvent(new MouseEvent('mousemove', { clientX: 80, clientY: 80 }));
    tick(50);
    fixture.detectChanges();

    expect(fixture.componentInstance.selected).toEqual(['A']);

    // Release mouse -> mousemove listener is removed and selectionEnded emits
    window.dispatchEvent(new MouseEvent('mouseup', { clientX: 80, clientY: 80 }));
    tick(50);
    fixture.detectChanges();

    const removedMouseMove = removeListenerSpy.calls.allArgs().filter((args) => args[0] === 'mousemove').length;
    expect(removedMouseMove).toBe(1);
    expect(fixture.componentInstance.endedItems).toEqual(['A']);

    fixture.destroy();
  }));
});

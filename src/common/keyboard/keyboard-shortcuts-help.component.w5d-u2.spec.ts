/**
 * @fileoverview Regression tests for KeyboardShortcutsHelpComponent per-instance scroll listeners and non-Element event safety (W5D-U2 / T3_ts_dui-S06-08).
 * @zh KeyboardShortcutsHelpComponent 实例级滚动监听器隔离清理与非 Element 事件目标防护回归测试（W5D-U2 / T3_ts_dui-S06-08）。
 */

import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { Pipe, PipeTransform } from '@angular/core';
import { KeyboardShortcutsHelpComponent } from './keyboard-shortcuts-help.component';
import { KeyboardShortcutsHelpService } from './keyboard-shortcuts-help.service';
import { KeyboardShortcutsService } from './keyboard-shortcuts.service';
import { KeyboardShortcutsHelpItemComponent } from './keyboard-shortcuts-help-item.component';

@Pipe({ name: 'translate', standalone: false })
class MockTranslatePipe implements PipeTransform {
  transform(value: string): string {
    return value;
  }
}

@Component({
  standalone: false,
  template: `
    <keyboard-shortcuts-help #first [disableScrolling]="disableFirst"></keyboard-shortcuts-help>
    <keyboard-shortcuts-help #second [disableScrolling]="disableSecond"></keyboard-shortcuts-help>
  `
})
class DualHelpHostComponent {
  disableFirst = true;
  disableSecond = true;
}

describe('KeyboardShortcutsHelpComponent (W5D-U2 / T3_ts_dui-S06-08)', () => {
  let fixture: ComponentFixture<DualHelpHostComponent>;
  let firstComp: KeyboardShortcutsHelpComponent;
  let secondComp: KeyboardShortcutsHelpComponent;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [NoopAnimationsModule],
      declarations: [
        DualHelpHostComponent,
        KeyboardShortcutsHelpComponent,
        KeyboardShortcutsHelpItemComponent,
        MockTranslatePipe
      ],
      providers: [KeyboardShortcutsService, KeyboardShortcutsHelpService]
    });

    fixture = TestBed.createComponent(DualHelpHostComponent);
    fixture.detectChanges();
    const debugEls = fixture.debugElement.queryAll(
      (de) => de.componentInstance instanceof KeyboardShortcutsHelpComponent
    );
    firstComp = debugEls[0].componentInstance as KeyboardShortcutsHelpComponent;
    secondComp = debugEls[1].componentInstance as KeyboardShortcutsHelpComponent;
    firstComp.labels = [];
    secondComp.labels = [];
  });

  afterEach(() => {
    fixture.destroy();
    TestBed.resetTestingModule();
  });

  it('prevents page wheel scrolling outside modal, allows inside modal (including Text node), and restores on hide', () => {
    firstComp.reveal();
    fixture.detectChanges();

    const outsideDiv = document.createElement('div');
    document.body.appendChild(outsideDiv);
    const modalDiv = document.createElement('div');
    modalDiv.className = 'help-modal';
    const textNode = document.createTextNode('shortcut item');
    modalDiv.appendChild(textNode);
    document.body.appendChild(modalDiv);

    try {
      const outsideWheel = new Event('wheel', { bubbles: true, cancelable: true });
      outsideDiv.dispatchEvent(outsideWheel);
      expect(outsideWheel.defaultPrevented).toBe(true);

      const insideWheel = new Event('wheel', { bubbles: true, cancelable: true });
      modalDiv.dispatchEvent(insideWheel);
      expect(insideWheel.defaultPrevented).toBe(false);

      const textWheel = new Event('wheel', { bubbles: true, cancelable: true });
      textNode.dispatchEvent(textWheel);
      expect(textWheel.defaultPrevented).toBe(false);

      firstComp.hide();

      const wheelAfterHide = new Event('wheel', { bubbles: true, cancelable: true });
      outsideDiv.dispatchEvent(wheelAfterHide);
      expect(wheelAfterHide.defaultPrevented).toBe(false);
    } finally {
      outsideDiv.remove();
      modalDiv.remove();
    }
  });

  it('does not leak window scroll listeners when two instances open concurrently and close sequentially', () => {
    const added: Array<{ type: string; listener: EventListenerOrEventListenerObject }> = [];
    const removed: Array<{ type: string; listener: EventListenerOrEventListenerObject }> = [];
    const origAdd = window.addEventListener.bind(window);
    const origRemove = window.removeEventListener.bind(window);
    spyOn(window, 'addEventListener').and.callFake(
      (type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions) => {
        if (type === 'wheel' || type === 'touchmove' || type === 'DOMMouseScroll' || type === 'keydown') {
          added.push({ type, listener });
        }
        origAdd(type, listener, options);
      }
    );
    spyOn(window, 'removeEventListener').and.callFake(
      (type: string, listener: EventListenerOrEventListenerObject, options?: boolean | EventListenerOptions) => {
        if (type === 'wheel' || type === 'touchmove' || type === 'DOMMouseScroll' || type === 'keydown') {
          removed.push({ type, listener });
        }
        origRemove(type, listener, options);
      }
    );

    const outsideDiv = document.createElement('div');
    document.body.appendChild(outsideDiv);

    try {
      firstComp.reveal();
      secondComp.reveal();
      expect(added.length).toBe(8); // 4 events x 2 instances

      // Closing first instance unbinds only first instance's 4 listeners; second still blocks scroll
      firstComp.hide();
      expect(removed.length).toBe(4);
      const wheelWhileSecondOpen = new Event('wheel', { bubbles: true, cancelable: true });
      outsideDiv.dispatchEvent(wheelWhileSecondOpen);
      expect(wheelWhileSecondOpen.defaultPrevented).toBe(true);

      // Closing second instance unbinds remaining 4 listeners and restores scrolling
      secondComp.hide();
      expect(removed.length).toBe(8);
      const wheelAfterAllClosed = new Event('wheel', { bubbles: true, cancelable: true });
      outsideDiv.dispatchEvent(wheelAfterAllClosed);
      expect(wheelAfterAllClosed.defaultPrevented).toBe(false);
    } finally {
      outsideDiv.remove();
    }
  });

  it('cleans up scroll listeners even if disableScrolling is toggled false before hide/destroy', () => {
    const outsideDiv = document.createElement('div');
    document.body.appendChild(outsideDiv);

    try {
      firstComp.reveal();
      const blocked = new Event('wheel', { bubbles: true, cancelable: true });
      outsideDiv.dispatchEvent(blocked);
      expect(blocked.defaultPrevented).toBe(true);

      // Flip disableScrolling to false while modal is open, then hide
      firstComp.disableScrolling = false;
      firstComp.hide();

      const afterHide = new Event('wheel', { bubbles: true, cancelable: true });
      outsideDiv.dispatchEvent(afterHide);
      expect(afterHide.defaultPrevented).toBe(false);
    } finally {
      outsideDiv.remove();
    }
  });

  it('handles non-Element event targets (window/document) without throwing TypeError', () => {
    firstComp.reveal();

    const windowWheel = new Event('wheel', { cancelable: true });
    expect(() => window.dispatchEvent(windowWheel)).not.toThrow();
    expect(windowWheel.defaultPrevented).toBe(true);

    const docWheel = new Event('wheel', { bubbles: true, cancelable: true });
    expect(() => document.dispatchEvent(docWheel)).not.toThrow();
    expect(docWheel.defaultPrevented).toBe(true);

    firstComp.hide();
  });
});

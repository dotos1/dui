/**
 * @fileoverview Regression tests for KeyboardShortcutsService non-Element targets and contenteditable handling (W5B1-D3 / T3_ts_dui-S06-04).
 * @zh KeyboardShortcutsService 非 Element 目标与 contenteditable 判定回归测试（W5B1-D3 / T3_ts_dui-S06-04）。
 */

import { AllowIn } from './keyboard-shortcuts.interfaces';
import { KeyboardShortcutsService } from './keyboard-shortcuts.service';

function dispatchKey(target: EventTarget, key: string, keyCode: number): void {
  const down = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  Object.defineProperty(down, 'keyCode', { get: () => keyCode });
  Object.defineProperty(down, 'which', { get: () => keyCode });
  target.dispatchEvent(down);
  const up = new KeyboardEvent('keyup', { key, bubbles: true });
  target.dispatchEvent(up);
}

describe('KeyboardShortcutsService (W5B1-D3 / T3_ts_dui-S06-04)', () => {
  let service: KeyboardShortcutsService;

  beforeEach(() => {
    service = new KeyboardShortcutsService(document);
  });

  afterEach(() => {
    service.ngOnDestroy();
  });

  it('survives document and Text-node event targets without terminating combo or sequence streams', () => {
    let comboFired = 0;
    let sequenceFired = 0;
    service.add([
      { key: 'f8', command: () => comboFired++ },
      { key: 'g i', command: () => sequenceFired++ }
    ]);

    // Dispatch directly on document (target is Document, which lacks getAttribute)
    expect(() => dispatchKey(document, 'F8', 119)).not.toThrow();
    expect(comboFired).toBe(1);

    // Dispatch on a Text node (not an Element)
    const host = document.createElement('div');
    const textNode = document.createTextNode('hello');
    host.appendChild(textNode);
    document.body.appendChild(host);
    try {
      expect(() => dispatchKey(textNode, 'F8', 119)).not.toThrow();
      expect(comboFired).toBe(2);

      // Sequence stream must also remain alive after non-Element target events
      expect(() => {
        dispatchKey(document, 'g', 71);
        dispatchKey(document, 'i', 73);
      }).not.toThrow();
      expect(sequenceFired).toBe(1);

      // Normal DOM element events continue firing afterwards
      dispatchKey(document.body, 'F8', 119);
      expect(comboFired).toBe(3);
    } finally {
      host.remove();
    }
  });

  it('treats contenteditable="false" as non-editable and contenteditable="" / "true" as editable', () => {
    let normalFired = 0;
    let editableAllowedFired = 0;
    service.add([
      { key: 'f9', command: () => normalFired++ },
      { key: 'f10', allowIn: [AllowIn.ContentEditable], command: () => editableAllowedFired++ }
    ]);

    const nonEditable = document.createElement('div');
    nonEditable.setAttribute('contenteditable', 'false');
    const emptyEditable = document.createElement('div');
    emptyEditable.setAttribute('contenteditable', '');
    const trueEditable = document.createElement('div');
    trueEditable.setAttribute('contenteditable', 'true');
    const childText = document.createTextNode('inside editable');
    trueEditable.appendChild(childText);

    document.body.appendChild(nonEditable);
    document.body.appendChild(emptyEditable);
    document.body.appendChild(trueEditable);

    try {
      // contenteditable="false" MUST allow shortcuts
      dispatchKey(nonEditable, 'F9', 120);
      expect(normalFired).toBe(1);

      // contenteditable="" and contenteditable="true" (including child text) MUST block default shortcuts
      dispatchKey(emptyEditable, 'F9', 120);
      dispatchKey(trueEditable, 'F9', 120);
      dispatchKey(childText, 'F9', 120);
      expect(normalFired).toBe(1);

      // Explicit allowIn: [AllowIn.ContentEditable] MUST still fire inside contenteditable="true"
      dispatchKey(trueEditable, 'F10', 121);
      expect(editableAllowedFired).toBe(1);
    } finally {
      nonEditable.remove();
      emptyEditable.remove();
      trueEditable.remove();
    }
  });
});

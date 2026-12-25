/**
 * @fileoverview Regression tests for Wave 5B-1 Batch D9 item T3_ts_dui-S20-05 (HighlightComponent ReDoS fix).
 * @zh Wave 5B-1 Batch D9 `T3_ts_dui-S20-05` 回归测试：HighlightComponent._render 消除灾难性回溯 ReDoS。
 */

import { ChangeDetectorRef, ElementRef, Renderer2 } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { HighlightComponent } from './highlight.component';

describe('HighlightComponent._render ReDoS protection (T3_ts_dui-S20-05)', () => {
  let component: HighlightComponent;

  function renderCode(contents: string): string {
    const fn = Reflect.get(component, '_render');
    if (typeof fn !== 'function') {
      throw new Error('_render method missing');
    }
    return String(fn.call(component, contents));
  }

  beforeEach(() => {
    const rendererStub: Renderer2 = jasmine.createSpyObj<Renderer2>('Renderer2', ['setProperty']);
    const sanitizerStub: DomSanitizer = jasmine.createSpyObj<DomSanitizer>('DomSanitizer', ['sanitize']);
    const cdrStub: ChangeDetectorRef = jasmine.createSpyObj<ChangeDetectorRef>('ChangeDetectorRef', ['detectChanges']);
    component = new HighlightComponent(
      rendererStub,
      new ElementRef(document.createElement('div')),
      sanitizerStub,
      cdrStub
    );
    component.setLanguage('typescript');
  });

  it('trims leading/trailing blank lines, strips shared indentation, and highlights normal code', () => {
    const input: string = '\n  \t \n    const x = 1;\n    const y = 2;   \n  \n\t ';
    const html: string = renderCode(input);

    expect(component.copyContent).toBe('const x = 1;\nconst y = 2;');
    expect(html).toContain('const');
    expect(html).toContain('hljs-keyword');
  });

  it('handles adversarial tab and newline runs in linear time without catastrophic backtracking', () => {
    const payloads: string[] = [
      '\t'.repeat(10000) + 'const a = 1;',
      'const a = 1;\n' + '\t'.repeat(10000) + 'const b = 2;',
      '\n\t'.repeat(5000) + 'const c = 3;',
    ];

    const start: number = Date.now();
    for (const payload of payloads) {
      const rendered: string = renderCode(payload);
      expect(typeof rendered).toBe('string');
      expect(rendered.length).toBeGreaterThan(0);
    }
    const elapsedMs: number = Date.now() - start;
    expect(elapsedMs).toBeLessThan(1000);
  });
});

/**
 * @fileoverview Regression tests for IconSpriteDirective attribute whitelist and null-safety (T3_ts_dui-S05-06).
 * @zh IconSpriteDirective 属性名白名单 XSS 防护与空值判空回归测试（T3_ts_dui-S05-06）。
 */

import { ElementRef, Renderer2 } from '@angular/core';
import { IconSpriteDirective } from './icon-sprite.directive';

describe('IconSpriteDirective XSS protection and null-safety (T3_ts_dui-S05-06)', () => {
  let hostSvg: SVGSVGElement;
  let setAttributeSpy: jasmine.Spy;
  let directive: IconSpriteDirective;

  beforeEach(() => {
    hostSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    setAttributeSpy = jasmine.createSpy('setAttribute').and.callFake(
      (el: Element, name: string, value: string) => {
        el.setAttribute(name, value);
      },
    );
    const renderer: Renderer2 = Object.assign(Object.create(Renderer2.prototype), {
      setAttribute: setAttributeSpy,
    });
    directive = new IconSpriteDirective(renderer, new ElementRef(hostSvg));
  });

  it('applies safe single and multiple SVG/ARIA/data attribute tuples', () => {
    directive.attribute = ['aria-hidden', 'true'];
    directive.ngOnInit();
    expect(hostSvg.getAttribute('aria-hidden')).toBe('true');

    setAttributeSpy.calls.reset();
    directive.attribute = [
      ['role', 'img'],
      ['focusable', 'false'],
      ['data-testid', 'icon-save'],
      ['fill', 'currentColor'],
      ['viewBox', '0 0 24 24'],
      ['tabindex', '0'],
    ];
    directive.ngOnInit();

    expect(setAttributeSpy).toHaveBeenCalledTimes(6);
    expect(hostSvg.getAttribute('role')).toBe('img');
    expect(hostSvg.getAttribute('focusable')).toBe('false');
    expect(hostSvg.getAttribute('data-testid')).toBe('icon-save');
    expect(hostSvg.getAttribute('fill')).toBe('currentColor');
    expect(hostSvg.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(hostSvg.getAttribute('tabindex')).toBe('0');
  });

  it('blocks event handler attributes, href/xlink:href, style, and malformed attribute names', () => {
    directive.attribute = [
      ['onload', 'alert(1)'],
      ['ONCLICK', 'alert(2)'],
      ['onmouseover', 'alert(3)'],
      ['href', 'javascript:alert(4)'],
      ['xlink:href', 'javascript:alert(5)'],
      ['style', 'background:url(javascript:alert(6))'],
      ['src', 'javascript:alert(7)'],
      ['srcdoc', '<script>alert(8)</script>'],
      ['xmlns:xlink', 'http://evil.example/'],
      ['data-x="1" onload', 'alert(9)'],
      ['', 'empty-name'],
      ['aria-label', 'Safe Icon'],
    ];

    directive.ngOnInit();

    // Only the safe attribute is applied
    expect(setAttributeSpy).toHaveBeenCalledTimes(1);
    expect(setAttributeSpy).toHaveBeenCalledWith(hostSvg, 'aria-label', 'Safe Icon');
    expect(hostSvg.getAttribute('onload')).toBeNull();
    expect(hostSvg.getAttribute('onclick')).toBeNull();
    expect(hostSvg.getAttribute('href')).toBeNull();
    expect(hostSvg.getAttribute('xlink:href')).toBeNull();
    expect(hostSvg.getAttribute('style')).toBeNull();
  });

  it('does not throw when attribute is undefined, null, empty array, or contains empty entries', () => {
    // directive.attribute starts as undefined
    expect(() => directive.ngOnInit()).not.toThrow();

    directive.attribute = JSON.parse('null');
    expect(() => directive.ngOnInit()).not.toThrow();

    directive.attribute = [];
    expect(() => directive.ngOnInit()).not.toThrow();

    const sparseList: Array<[string, string]> = JSON.parse('[null, [], ["id", "ok-icon"]]');
    directive.attribute = sparseList;
    expect(() => directive.ngOnInit()).not.toThrow();
    expect(hostSvg.getAttribute('id')).toBe('ok-icon');
  });
});

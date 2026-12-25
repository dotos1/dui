/**
 * @fileoverview Wave 5B-1 Batch D2 regression tests for `svg-util.removeAttributes` (T3_ts_dui-S06-01).
 * @zh Wave 5B-1 Batch D2 回归测试：`svg-util.removeAttributes`（避免 O(2^D) 指数级遍历爆炸）。
 */

import { removeAttributes } from './svg-util';

const SVG_NS = 'http://www.w3.org/2000/svg';

describe('svg-util.removeAttributes (W5B1-D2: S06-01)', () => {
  it('negative (performance): processes 35-level nested SVG in linear time with a single getElementsByTagName traversal', () => {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('fill', 'black');
    svg.setAttribute('width', '100');

    let parent: Element = svg;
    const depth = 35;
    for (let i = 0; i < depth; i++) {
      const g = document.createElementNS(SVG_NS, 'g');
      g.setAttribute('fill', `color-${i}`);
      g.setAttribute('data-keep', `level-${i}`);
      parent.appendChild(g);
      parent = g;
    }
    const leaf = document.createElementNS(SVG_NS, 'path');
    leaf.setAttribute('fill', 'red');
    leaf.setAttribute('stroke', '');
    leaf.setAttribute('d', 'M0 0 L10 10');
    parent.appendChild(leaf);

    const childGetByTagSpy = spyOn(svg.firstElementChild as Element, 'getElementsByTagName').and.callThrough();
    const start = Date.now();
    removeAttributes(svg, ['fill', 'stroke']);
    const elapsedMs = Date.now() - start;

    // Linear traversal finishes in a few ms (O(2^35) would never finish) and never recurses into descendants
    expect(elapsedMs).toBeLessThan(500);
    expect(childGetByTagSpy).not.toHaveBeenCalled();

    // Verify root, intermediate nodes, and deepest leaf all had target attributes removed
    expect(svg.hasAttribute('fill')).toBe(false);
    expect(svg.getAttribute('width')).toBe('100');
    expect(leaf.hasAttribute('fill')).toBe(false);
    expect(leaf.hasAttribute('stroke')).toBe(false);
    expect(leaf.getAttribute('d')).toBe('M0 0 L10 10');
    expect(svg.querySelectorAll('[fill]').length).toBe(0);
    expect(svg.querySelectorAll('[data-keep]').length).toBe(depth);
  });

  it('positive: removes specified attributes from root and sibling branches while preserving other attributes', () => {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('id', 'root');
    svg.setAttribute('style', 'color:red');

    const rect = document.createElementNS(SVG_NS, 'rect');
    rect.setAttribute('style', 'fill:blue');
    rect.setAttribute('x', '5');
    const circle = document.createElementNS(SVG_NS, 'circle');
    circle.setAttribute('style', 'fill:green');
    circle.setAttribute('r', '10');
    svg.appendChild(rect);
    svg.appendChild(circle);

    removeAttributes(svg, ['style']);

    expect(svg.hasAttribute('style')).toBe(false);
    expect(svg.getAttribute('id')).toBe('root');
    expect(rect.hasAttribute('style')).toBe(false);
    expect(rect.getAttribute('x')).toBe('5');
    expect(circle.hasAttribute('style')).toBe(false);
    expect(circle.getAttribute('r')).toBe('10');

    // Empty attrs array is a safe no-op
    expect(() => removeAttributes(svg, [])).not.toThrow();
    expect(svg.getAttribute('id')).toBe('root');
  });
});

/**
 * @fileoverview Regression tests for DuiBase safe expression evaluation (T3_ts_dui-S01-02) and isEmpty (T3_ts_dui-S01-04).
 * @zh DuiBase 受限表达式求值（T3_ts_dui-S01-02）与 isEmpty 判空逻辑（T3_ts_dui-S01-04）回归测试。
 */

import { DuiBase } from './duibase';
import { MixedCollection } from '../core/cache/mixed.collection';

describe('DuiBase safe expression evaluation (T3_ts_dui-S01-02)', () => {
  beforeEach(() => {
    spyOn(console, 'error').and.stub();
  });

  describe('evalStringExpression', () => {
    it('evaluates legitimate boolean, arithmetic, member, optional chaining, ternary, and safe method expressions', () => {
      const fn1 = DuiBase.evalStringExpression("model.status === 'active' && model.count > 0", ['model', 'formState', 'field']);
      expect(fn1).toBeDefined();
      expect(fn1!({ status: 'active', count: 3 }, {}, {})).toBe(true);
      expect(fn1!({ status: 'inactive', count: 3 }, {}, {})).toBe(false);

      const fn2 = DuiBase.evalStringExpression("['A', 'B'].includes(model.type) ? model.score * 2 : 0", ['model']);
      expect(fn2!({ type: 'B', score: 21 })).toBe(42);
      expect(fn2!({ type: 'C', score: 21 })).toBe(0);

      const fn3 = DuiBase.evalStringExpression('comp?.owner?.name?.trim().toLowerCase() === "admin"', ['comp', 'owner']);
      expect(fn3!({ owner: { name: '  Admin ' } }, null)).toBe(true);
      expect(fn3!({}, null)).toBe(false);

      const fn4 = DuiBase.evalStringExpression('this.comp.flag ?? false', ['comp', 'owner']);
      expect(fn4!.call({ comp: { flag: true } }, {}, {})).toBe(true);
      expect(fn4!.call({ comp: {} }, {}, {})).toBe(false);
    });

    it('blocks arbitrary code execution, globals, Function constructor escape, and prototype access', () => {
      const marker = '__w5b1_d1_xss_marker__';
      const g = globalThis as Record<string, unknown>;
      delete g[marker];

      const attacks = [
        'alert(1)',
        `window.${marker} = 1`,
        `globalThis.${marker} = 1`,
        'Function("return 1")()',
        'eval("1+1")',
        'comp.constructor.constructor("return 1")()',
        'comp["__proto__"]',
        'comp["constructor"]',
        'comp.evilMethod()',
        '(function(){ return 1; })()',
        '(() => 1)()',
        'comp.a = 1',
      ];

      for (const payload of attacks) {
        const fn = DuiBase.evalStringExpression(payload, ['comp', 'owner']);
        if (fn) {
          expect(() => fn({ evilMethod: () => { g[marker] = 'executed'; } }, {})).toThrow();
        } else {
          expect(fn).toBeUndefined();
        }
      }
      expect(g[marker]).toBeUndefined();
    });
  });

  describe('evalFunctionExpression', () => {
    it('supports safe return statements and safe dotted-path assignments on argument roots', () => {
      const fn1 = DuiBase.evalFunctionExpression('return btn.count + owner.offset;', ['btn', 'owner']);
      expect(fn1).toBeDefined();
      expect(fn1!({ count: 5 }, { offset: 7 })).toBe(12);

      const btn = { disabled: false, label: 'old' };
      const owner = { ready: true };
      const fn2 = DuiBase.evalFunctionExpression('btn.disabled = !owner.ready; btn.label = "done"; return btn.label;', ['btn', 'owner']);
      expect(fn2).toBeDefined();
      expect(fn2!(btn, owner)).toBe('done');
      expect(btn.disabled).toBe(false);
      expect(btn.label).toBe('done');
    });

    it('rejects arbitrary JS execution payloads without executing them', () => {
      const marker = '__w5b1_d1_fn_xss__';
      const g = globalThis as Record<string, unknown>;
      delete g[marker];

      const payloads = [
        `globalThis.${marker} = "pwned"`,
        'new Function("return 1")()',
        'btn.constructor.constructor("return 1")()',
        'btn.__proto__.polluted = true',
        'fetch("https://evil.example")',
        'btn.runEvil()',
      ];

      for (const payload of payloads) {
        const fn = DuiBase.evalFunctionExpression(payload, ['btn', 'owner']);
        if (fn) {
          expect(() => fn({ runEvil: () => { g[marker] = 'ran'; } }, {})).toThrow();
        } else {
          expect(fn).toBeUndefined();
        }
      }
      expect(g[marker]).toBeUndefined();
      expect(({} as Record<string, unknown>)['polluted']).toBeUndefined();
    });
  });

  describe('evalExpressionValueSetter', () => {
    it('safely writes valid dotted paths rooted at an allowed parameter', () => {
      const setter = DuiBase.evalExpressionValueSetter('comp.disable', ['expressionValue', 'comp', 'owner']);
      const comp = { disable: false, nested: { label: 'a' } };
      setter(true, comp, {});
      expect(comp.disable).toBe(true);

      const nestedSetter = DuiBase.evalExpressionValueSetter('comp.nested.label', ['expressionValue', 'comp', 'owner']);
      nestedSetter('updated', comp, {});
      expect(comp.nested.label).toBe('updated');
    });

    it('blocks comma expressions, arbitrary calls, bracket concatenation bypasses, and prototype pollution', () => {
      let called = false;
      const g = globalThis as Record<string, unknown>;
      const marker = '__w5b1_d1_setter_xss__';
      delete g[marker];
      const comp: Record<string, unknown> = {
        disable: false,
        trigger: () => { called = true; },
      };

      const maliciousKeys = [
        '(comp.trigger(), comp.disable)',
        'comp.trigger(); comp.disable',
        'comp["__pro" + "to__"].polluted',
        'comp.__proto__.polluted',
        'comp.constructor.prototype.polluted',
        `globalThis.${marker}`,
        'unknownRoot.disable',
        'disable',
      ];

      for (const key of maliciousKeys) {
        const setter = DuiBase.evalExpressionValueSetter(key, ['expressionValue', 'comp', 'owner']);
        expect(() => setter(true, comp, {})).not.toThrow();
      }

      expect(called).toBe(false);
      expect(comp['disable']).toBe(false);
      expect(g[marker]).toBeUndefined();
      expect(({} as Record<string, unknown>)['polluted']).toBeUndefined();
    });
  });
});

describe('DuiBase.isEmpty & MixedCollection regex filtering (T3_ts_dui-S01-04)', () => {
  it('returns true for genuinely empty values', () => {
    expect(DuiBase.isEmpty(null)).toBe(true);
    expect(DuiBase.isEmpty(undefined)).toBe(true);
    expect(DuiBase.isEmpty('')).toBe(true);
    expect(DuiBase.isEmpty('', false)).toBe(true);
    expect(DuiBase.isEmpty([])).toBe(true);
    expect(DuiBase.isEmpty({})).toBe(true);
    expect(DuiBase.isEmpty(Object.create(null))).toBe(true);
    expect(DuiBase.isEmpty(new Map())).toBe(true);
    expect(DuiBase.isEmpty(new Set())).toBe(true);
  });

  it('respects allowBlank for empty string', () => {
    expect(DuiBase.isEmpty('', true)).toBe(false);
  });

  it('does NOT misclassify RegExp, Date, primitives, or arrays/objects with falsy elements as empty', () => {
    expect(DuiBase.isEmpty(/^abc/i, false)).toBe(false);
    expect(DuiBase.isEmpty(new Date(), false)).toBe(false);
    expect(DuiBase.isEmpty(0)).toBe(false);
    expect(DuiBase.isEmpty(false)).toBe(false);
    expect(DuiBase.isEmpty([0])).toBe(false);
    expect(DuiBase.isEmpty([false])).toBe(false);
    expect(DuiBase.isEmpty([''])).toBe(false);
    expect(DuiBase.isEmpty({ a: 0 })).toBe(false);
    expect(DuiBase.isEmpty({ a: false })).toBe(false);
    expect(DuiBase.isEmpty({ a: '' })).toBe(false);
    expect(DuiBase.isEmpty(new Map([['k', 0]]))).toBe(false);
    expect(DuiBase.isEmpty(new Set([0]))).toBe(false);
  });

  it('restores MixedCollection.filter and findIndex with RegExp values', () => {
    interface Entry { id: string; name: string }
    const col = new MixedCollection<Entry>(false, (o: Entry) => o.id);
    col.add('1', { id: '1', name: 'Alpha' });
    col.add('2', { id: '2', name: 'Beta' });
    col.add('3', { id: '3', name: 'Alpine' });

    const filtered = col.filter('name', /^Alp/, false, true);
    expect(filtered.getCount()).toBe(2);
    expect(filtered.items.map((x: Entry) => x.name)).toEqual(['Alpha', 'Alpine']);

    const idx = col.findIndex('name', /^Bet/, 0, false, true);
    expect(idx).toBe(1);

    // Empty string still returns full clone for filter and -1 for findIndex
    expect(col.filter('name', '', false, false).getCount()).toBe(3);
    expect(col.findIndex('name', '', 0, false, false)).toBe(-1);
  });
});

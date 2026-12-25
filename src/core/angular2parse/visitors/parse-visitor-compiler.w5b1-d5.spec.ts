/**
 * @fileoverview Regression tests for ParseVisitorCompiler security and semantics (Batch D5: S10-01, S10-06).
 * @zh ParseVisitorCompiler 安全性与求值语义回归测试（批次 D5：S10-01、S10-06）。
 */

import { Parse } from '../parse';
import { ParseVisitorCompiler } from './parse-visitor-compiler';
import { Binary, BindingPipe, ImplicitReceiver, LiteralPrimitive, PropertyRead, SafeMethodCall } from '../angular';

describe('ParseVisitorCompiler (W5B1-D5: S10-01 & S10-06)', () => {
  describe('S10-01: string literal escaping and prototype pollution protection', () => {
    it('blocks JS code injection via single quotes, backslashes, and newlines in string literals', () => {
      const parse = new Parse([]);
      const markerKey = '__w5b1_d5_injected__';
      const globals = globalThis as Record<string, unknown>;
      delete globals[markerKey];

      const payloadExpr = `"' + (globalThis.${markerKey} = true) + '"`;
      const fn = parse.eval(payloadExpr);
      const result = fn({});

      expect(globals[markerKey]).toBeUndefined();
      expect(result).toBe(`' + (globalThis.${markerKey} = true) + '`);

      const escapedExpr = `"line1\\nline2\\\\'quoted\\""`;
      expect(parse.eval(escapedExpr)({})).toBe(`line1\nline2\\'quoted"`);
    });

    it('blocks prototype chain escape via property read, keyed read, and literal maps', () => {
      const parse = new Parse([]);

      expect(() => parse.eval('"".constructor.constructor("return 1")()')).toThrow();
      expect(() => parse.eval('obj.__proto__')).toThrow();
      expect(() => parse.eval('obj.prototype')).toThrow();
      expect(() => parse.eval('{ "__proto__": 1 }')).toThrow();

      const keyedStatic = parse.eval('obj["constructor"]');
      expect(() => keyedStatic({ obj: {} })).toThrow();

      const keyedDynamic = parse.eval('obj[k]');
      expect(() => keyedDynamic({ obj: {}, k: 'constructor' })).toThrow();
      expect(() => keyedDynamic({ obj: {}, k: '__proto__' })).toThrow();
      expect(() => keyedDynamic({ obj: {}, k: 'prototype' })).toThrow();
    });

    it('blocks coerced array-literal keys, stateful toString() TOCTOU keys, and Function receiver/method calls', () => {
      const parse = new Parse([]);

      // Array-literal key coercion bypasses (e.g. ["constructor"] -> "constructor")
      const arrayBypass = parse.eval('""[["constructor"]][["constructor"]].call(null, "return 1337")()');
      expect(() => arrayBypass({})).toThrow();
      expect(() => parse.eval('obj[["__proto__"]]')({ obj: {} })).toThrow();
      expect(() => parse.eval('obj[["prototype"]]')({ obj: {} })).toThrow();
      expect(() => parse.eval('obj[[["constructor"]]]')({ obj: {} })).toThrow();

      // Custom toString() returning forbidden key on first call
      const toStringConstructor = {
        toString: () => 'constructor',
      };
      expect(() => parse.eval('obj[k]')({ obj: {}, k: toStringConstructor })).toThrow();

      // Stateful toString() TOCTOU: returns safe key first, forbidden key second -> must coerce once and only read safe key
      let calls = 0;
      const toctouKey = {
        toString: () => {
          calls += 1;
          return calls === 1 ? 'safe' : 'constructor';
        },
      };
      expect(parse.eval('obj[k]')({ obj: { safe: 'ok' }, k: toctouKey })).toBe('ok');
      expect(calls).toBe(1);

      // Symbol keys continue to work without String(symbol) TypeError
      const sym = Symbol('tag');
      expect(parse.eval('obj[k]')({ obj: { [sym]: 'sym-ok' }, k: sym })).toBe('sym-ok');

      // Direct Function references blocked in keyed read, property read, method call, and safe method call
      expect(() => parse.eval('obj[k]')({ obj: { f: Function }, k: 'f' })).toThrow();
      expect(() => parse.eval('obj.f')({ obj: { f: Function } })).toThrow();
      expect(() => parse.eval('obj?.f')({ obj: { f: Function } })).toThrow();
      expect(() => parse.eval('getFn().call(null, "return 1337")()')({ getFn: () => Function })).toThrow();
      expect(() => parse.eval('getFn()?.call(null, "return 1337")()')({ getFn: () => Function })).toThrow();
      expect(() => parse.eval('call(null, "return 1337")()')(Function)).toThrow();
      expect(() => parse.eval('"".trim.call.call(getFn(), null, "return 1337")()')({ getFn: () => Function })).toThrow();
      expect(() => parse.eval('obj.f("return 1337")')({ obj: { f: Function } })).toThrow();
      expect(() => parse.eval('obj?.f("return 1337")')({ obj: { f: Function } })).toThrow();

      // SafeMethodCall with receiver === Function directly
      const compiler = new ParseVisitorCompiler();
      const safeCallAst = new SafeMethodCall(
        { start: 0, end: 1 },
        new ImplicitReceiver({ start: 0, end: 0 }),
        'call',
        [new LiteralPrimitive({ start: 0, end: 1 }, null), new LiteralPrimitive({ start: 0, end: 1 }, 'return 1337')]
      );
      const compiledSafeCall = new Function('context', `return ${safeCallAst.visit(compiler)};`);
      expect(() => compiledSafeCall(Function)).toThrow();
    });

    it('rejects crafted AST nodes with invalid identifier, pipe name, or binary operator', () => {
      const compiler = new ParseVisitorCompiler();

      const badProp = new PropertyRead(
        { start: 0, end: 1 },
        new ImplicitReceiver({ start: 0, end: 0 }),
        "a'] + alert(1) + ['b"
      );
      expect(() => badProp.visit(compiler)).toThrow();

      const badPipe = new BindingPipe(
        { start: 0, end: 1 },
        new LiteralPrimitive({ start: 0, end: 1 }, 'x'),
        "p').transform(); alert(1); ('",
        []
      );
      expect(() => badPipe.visit(compiler)).toThrow();

      const badBinary = new Binary(
        { start: 0, end: 1 },
        '+ alert(1) +',
        new LiteralPrimitive({ start: 0, end: 1 }, 1),
        new LiteralPrimitive({ start: 0, end: 1 }, 2)
      );
      expect(() => badBinary.visit(compiler)).toThrow();
    });

    it('evaluates legitimate strings, arrays, maps, methods, and pipes properly', () => {
      const parse = new Parse([
        [
          {
            pipeName: 'shout',
            pipeInstance: {
              transform: (value: string, suffix: string) => `${value.toUpperCase()}${suffix}`,
            },
          },
        ],
      ]);

      expect(parse.eval(`"hello 'world'"`)({})).toBe(`hello 'world'`);
      expect(parse.eval(`['a', "b'c", 3]`)({})).toEqual(['a', "b'c", 3]);
      expect(parse.eval(`{ label: "o'k", count: 2 }`)({})).toEqual({ label: "o'k", count: 2 });
      expect(parse.eval(`items[1]`)({ items: ['x', 'y', 'z'] })).toBe('y');
      expect(parse.eval(`fmt("a'b", 42)`)({ fmt: (s: string, n: number) => `${s}:${n}` })).toBe("a'b:42");
      expect(parse.eval(`name | shout:"!"`)({ name: 'dotos' })).toBe('DOTOS!');
    });
  });

  describe('S10-06: PrefixNot, operator precedence, short-circuit, and safe navigation', () => {
    it('negates boolean expressions properly in visitPrefixNot', () => {
      const parse = new Parse([]);

      expect(parse.eval('!active')({ active: true })).toBe(false);
      expect(parse.eval('!active')({ active: false })).toBe(true);
      expect(parse.eval('!!value')({ value: 'non-empty' })).toBe(true);
      expect(parse.eval('!(a && b)')({ a: true, b: false })).toBe(true);
      expect(parse.eval('!(a && b)')({ a: true, b: true })).toBe(false);
    });

    it('preserves binary operator precedence and logical short-circuiting', () => {
      const parse = new Parse([]);

      expect(parse.eval('(a + b) * c')({ a: 2, b: 3, c: 4 })).toBe(20);
      expect(parse.eval('a + b * c')({ a: 2, b: 3, c: 4 })).toBe(14);
      expect(parse.eval('user && user.name')({ user: null })).toBeNull();
      expect(parse.eval('user && user.name')({ user: { name: 'Alice' } })).toBe('Alice');
      expect(parse.eval('fallback || user.name')({ fallback: 'default', user: null })).toBe('default');
    });

    it('returns undefined without throwing on null/undefined receiver in safe navigation', () => {
      const parse = new Parse([]);

      expect(parse.eval('a?.b')({ a: null })).toBeUndefined();
      expect(parse.eval('a?.b')({ a: undefined })).toBeUndefined();
      expect(parse.eval('a?.b?.c')({ a: { b: null } })).toBeUndefined();
      expect(parse.eval('a?.greet("hi")')({ a: null })).toBeUndefined();
      expect(parse.eval('a?.greet("hi")')({ a: {} })).toBeUndefined();
    });

    it('evaluates legitimate safe property reads and safe method calls once with proper binding', () => {
      const parse = new Parse([]);

      expect(parse.eval('a?.b?.c')({ a: { b: { c: 42 } } })).toBe(42);
      expect(parse.eval('a?.b?.c')({ a: { b: { c: 0 } } })).toBe(0);

      let calls = 0;
      const ctx = {
        getObj() {
          calls += 1;
          return {
            prefix: 'Hi',
            greet(name: string) {
              return `${this.prefix}, ${name}!`;
            },
          };
        },
      };
      expect(parse.eval('getObj()?.greet("D5")')(ctx)).toBe('Hi, D5!');
      expect(calls).toBe(1);
    });
  });
});

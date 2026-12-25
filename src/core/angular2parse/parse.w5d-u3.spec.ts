/**
 * @fileoverview Regression tests for Wave 5D dui-u3 S10-15: Parse bounded LRU caches and Parser per-call error isolation.
 * @zh Wave 5D dui-u3 S10-15 回归测试：验证 `Parse` 表达式缓存受 LRU 容量上限约束，且单例 `Parser` 的解析错误不会跨调用泄漏或污染后续正常解析。
 */

import { Lexer, Parser } from './angular';
import { Parse } from './parse';

describe('Parse LRU cache & Parser error isolation (W5D dui-u3 S10-15)', () => {
  it('positive: eval 与 calc 正常解析求值并复用缓存函数引用', () => {
    const service = new Parse([]);
    const evalFn1 = service.eval('a + b * 2');
    const evalFn2 = service.eval('a + b * 2');
    expect(evalFn1).toBe(evalFn2);
    expect(evalFn1({ a: 3, b: 4 })).toBe(11);

    const calcFn1 = service.calc('a * 10 + b');
    const calcFn2 = service.calc('a * 10 + b');
    expect(calcFn1).toBe(calcFn2);
    expect(calcFn1({ a: 3, b: 4 })).toBe(34);

    const interpFn = service.calc('{{ name }}');
    expect(interpFn({ name: 'DotOS' })).toBe('DotOS');
  });

  it('negative: 写入超过 MAX_CACHE_SIZE 个表达式时触发 LRU 淘汰，热点保留且最久未用项被淘汰', () => {
    const service = new Parse([]);
    const max = Parse.MAX_CACHE_SIZE;

    // 写入首个热点表达式
    const hotEvalExpr = 'x + 0';
    const hotCalcExpr = 'y + 0';
    const hotEvalFn = service.eval(hotEvalExpr);
    const hotCalcFn = service.calc(hotCalcExpr);

    // 写入第 2 个作为即将被淘汰的最久未用项
    const coldEvalExpr = 'x + 1';
    const coldCalcExpr = 'y + 1';
    const coldEvalFn = service.eval(coldEvalExpr);
    const coldCalcFn = service.calc(coldCalcExpr);

    // 填满剩余缓存槽位
    for (let i = 2; i < max; i++) {
      service.eval(`x + ${i}`);
      service.calc(`y + ${i}`);
    }

    // 再次命中热点表达式以刷新其 LRU 顺序
    expect(service.eval(hotEvalExpr)).toBe(hotEvalFn);
    expect(service.calc(hotCalcExpr)).toBe(hotCalcFn);

    // 写入新表达式触发淘汰（应淘汰 x + 1 / y + 1，保留热点 x + 0 / y + 0）
    for (let i = max; i < max + 5; i++) {
      service.eval(`x + ${i}`);
      service.calc(`y + ${i}`);
    }

    expect(service.eval(hotEvalExpr)).toBe(hotEvalFn);
    expect(service.calc(hotCalcExpr)).toBe(hotCalcFn);

    // 冷项已被淘汰，再次解析会返回全新的函数引用且结果仍正确
    const recompiledEval = service.eval(coldEvalExpr);
    const recompiledCalc = service.calc(coldCalcExpr);
    expect(recompiledEval).not.toBe(coldEvalFn);
    expect(recompiledCalc).not.toBe(coldCalcFn);
    expect(recompiledEval({ x: 10 })).toBe(11);
    expect(recompiledCalc({ y: 20 })).toBe(21);
  });

  it('negative: 单例 Parser 解析非法表达式产生的错误不会污染后续正常解析，且历史结果错误数组不被后续调用篡改', () => {
    const parser = new Parser(new Lexer());

    const okBefore = parser.parseBinding('a + b', 'before');
    expect(okBefore.errors).toEqual([]);

    // 触发各种解析错误
    const badBinding = parser.parseBinding('a +', 'bad-binding');
    expect(badBinding.errors.length).toBeGreaterThan(0);

    const badInterpolation = parser.parseInterpolation('{{ }}', 'bad-interp');
    expect(badInterpolation.errors.length).toBeGreaterThan(0);

    const badAction = parser.parseAction('{{ a }}', 'bad-action');
    expect(badAction.errors.length).toBeGreaterThan(0);

    const badSimple = parser.parseSimpleBinding('a | pipe', 'bad-simple');
    expect(badSimple.errors.length).toBeGreaterThan(0);

    // 后续正常解析的 errors 必须完全干净
    const okBinding = parser.parseBinding('a + b', 'ok-binding');
    expect(okBinding.errors).toEqual([]);

    const okInterpolation = parser.parseInterpolation('Hi {{ user }}', 'ok-interp');
    expect(okInterpolation.errors).toEqual([]);

    const okAction = parser.parseAction('save(item)', 'ok-action');
    expect(okAction.errors).toEqual([]);

    const okSimple = parser.parseSimpleBinding('a + b', 'ok-simple');
    expect(okSimple.errors).toEqual([]);

    const okTemplate = parser.parseTemplateBindings('ngIf', 'cond', 'ok-tmpl');
    expect(okTemplate.errors).toEqual([]);

    const okLiteral = parser.wrapLiteralPrimitive('plain', 'ok-lit');
    expect(okLiteral.errors).toEqual([]);

    // 早期正常结果的 errors 数组也不应被后续错误解析反向污染
    expect(okBefore.errors).toEqual([]);
    expect(okBefore.errors).not.toBe(okBinding.errors);
  });
});

/**
 * @fileoverview Regression tests for DuiBase metadata script evaluation (T3_ts_dui-S01-02) and isEmpty (T3_ts_dui-S01-04).
 * @zh DuiBase 元数据脚本执行（T3_ts_dui-S01-02）与 isEmpty 判空逻辑（T3_ts_dui-S01-04）回归测试。
 */

import { DuiBase } from './duibase';
import { MixedCollection } from '../core/cache/mixed.collection';

/**
 * 元数据脚本由开发人员维护，必须能执行完整 JS。下面标「现场」的写法取自 gpra 的
 * ctrl_button.button_js / hide_expression / disable_expression、ctrl_input.hide_expression、
 * map_layermenu.script（库里是多层 base64 / URL 编码，此处为解码后的原文）。
 */
describe('DuiBase 元数据脚本与表达式按完整 JS 执行（T3_ts_dui-S01-02 终审）', () => {
  const g = globalThis as Record<string, unknown>;
  let errorSpy: jasmine.Spy;

  beforeEach(() => {
    errorSpy = spyOn(console, 'error').and.stub();
  });

  afterEach(() => {
    delete g['ExternalItems'];
    delete g['using'];
  });

  describe('evalStringExpression', () => {
    const run = (expr: string, names: string[], ...args: unknown[]): unknown => {
      const fn = DuiBase.evalStringExpression(expr, names);
      expect(fn).toBeDefined();
      return fn!(...args);
    };

    it('现场：列表按钮按选中行禁用（无参方法调用 + 下标取字段）', () => {
      const expr = "owner.getSelection().length!==1||owner.getSelection()[0]['CURRENT_STATUS']!=20";
      const names = ['comp', 'owner'];
      expect(run(expr, names, {}, { getSelection: () => [{ CURRENT_STATUS: '20' }] })).toBe(false);
      expect(run(expr, names, {}, { getSelection: () => [{ CURRENT_STATUS: 1 }] })).toBe(true);
      expect(run(expr, names, {}, { getSelection: () => [] })).toBe(true);
    });

    it('现场：字段按 model 值隐藏', () => {
      const names = ['model', 'formState', 'field'];
      expect(run("model.facility_parameter!='boolean'", names, { facility_parameter: 'boolean' })).toBe(false);
      expect(run("model.meter_type!='Venturi'||model.meter_type!='Orifice'", names, { meter_type: 'Venturi' })).toBe(true);
    });

    it('代码里的写法：任意方法、链式取表单值、全局函数', () => {
      const owner = { secret: () => true, getForm: () => ({ form: { value: { source_type: '0', data_pattern: '2' } } }) };
      expect(run('owner.secret()', ['comp', 'owner'], {}, owner)).toBe(true);
      expect(run('owner.getForm().form.value.source_type!="0"||owner.getForm().form.value.data_pattern=="2"', ['comp', 'owner'], {}, owner)).toBe(true);
      expect(run('Number(model.obj) > 1', ['model'], { obj: '2' })).toBe(true);
    });

    it('箭头函数、正则、模板串、立即执行函数都能用', () => {
      expect(run('model.rows.some(r => r.qty > 3)', ['model'], { rows: [{ qty: 1 }, { qty: 5 }] })).toBe(true);
      expect(run('/^P-\\d+$/.test(model.code)', ['model'], { code: 'P-12' })).toBe(true);
      expect(run('`${model.a}-${model.b}`', ['model'], { a: 1, b: 2 })).toBe('1-2');
      expect(run('(function(m){ if (m.x) { return 1; } return 2; })(model)', ['model'], { x: false })).toBe(2);
    });

    it('语法错误返回 undefined 并留日志', () => {
      expect(DuiBase.evalStringExpression('model.a ===', ['model'])).toBeUndefined();
      expect(errorSpy).toHaveBeenCalled();
    });
  });

  describe('evalFunctionExpression', () => {
    it('现场：按钮脚本先 using 再调用全局命名空间的方法', () => {
      const calls: unknown[] = [];
      g['using'] = (name: string) => calls.push(name);
      g['ExternalItems'] = { combinationSearch: { onInputReturn: (b: unknown) => calls.push(b) } };
      const btn = { name: 'b' };
      const fn = DuiBase.evalFunctionExpression(
        'using("ExternalItems.combinationSearch.onInputReturn");\nExternalItems.combinationSearch.onInputReturn(btn);',
        ['btn', 'owner'],
      );
      fn!(btn, {});
      expect(calls).toEqual(['ExternalItems.combinationSearch.onInputReturn', btn]);
    });

    it('现场：图层菜单脚本用 this 调用方法；占位脚本 undefined 不报错', () => {
      const extentions = jasmine.createSpy('extentions');
      DuiBase.evalFunctionExpression("this.extentions('terrain-clipplane');", ['btn', 'owner'])!.call({ extentions }, {}, {});
      expect(extentions).toHaveBeenCalledWith('terrain-clipplane');
      expect(DuiBase.evalFunctionExpression('undefined', ['btn', 'owner'])!({}, {})).toBeUndefined();
    });

    it('多语句：var / const、if、for、try、箭头函数、new、任意方法与赋值', () => {
      const owner = { rows: [1, 2, 3], total: 0, refresh: jasmine.createSpy('refresh'), on: (cb: (n: number) => void) => cb(7) };
      const fn = DuiBase.evalFunctionExpression(
        `var sum = 0;
         for (const r of owner.rows) { if (r === 2) { continue; } sum += r; }
         owner.on(n => { sum += n; });
         try { owner.missing(); } catch (e) { btn.failed = true; }
         owner.total = sum; btn.at = new Date(0).getTime();
         // 行尾注释
         owner.refresh();
         return sum;`,
        ['btn', 'owner'],
      );
      const btn: Record<string, unknown> = {};
      expect(fn!(btn, owner)).toBe(11);
      expect(owner.total).toBe(11);
      expect(owner.refresh).toHaveBeenCalledTimes(1);
      expect(btn).toEqual({ failed: true, at: 0 });
    });
  });

  describe('evalExpressionValueSetter', () => {
    const names = ['expressionValue', 'comp', 'owner'];

    it('写点分路径、下标路径和带引号的键', () => {
      const comp = { disable: false, items: [{ text: 'a' }], attrs: {} as Record<string, unknown> };
      DuiBase.evalExpressionValueSetter('comp.disable', names)(true, comp, {});
      DuiBase.evalExpressionValueSetter('comp.items[0].text', names)('b', comp, {});
      DuiBase.evalExpressionValueSetter("comp.attrs['data-id']", names)(9, comp, {});
      expect(comp).toEqual({ disable: true, items: [{ text: 'b' }], attrs: { 'data-id': 9 } });
    });

    it('原型链上的键不写', () => {
      for (const key of ['comp.__proto__.polluted', 'comp["constructor"].prototype.polluted']) {
        DuiBase.evalExpressionValueSetter(key, names)(true, {}, {});
      }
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

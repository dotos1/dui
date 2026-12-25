import { ChangeDetectorRef, SimpleChange } from '@angular/core';
import { QueryBuilderComponent } from './query-builder.component';
import { QueryBuilderConfig, Rule } from './query-builder.interfaces';

function createQueryBuilder(config?: QueryBuilderConfig): QueryBuilderComponent {
  const cdr = {
    markForCheck: jasmine.createSpy('markForCheck'),
    detectChanges: jasmine.createSpy('detectChanges'),
  } as Partial<ChangeDetectorRef> as ChangeDetectorRef;
  const comp = new QueryBuilderComponent(cdr);
  if (config !== undefined) {
    comp.config = config;
    comp.ngOnChanges({
      config: new SimpleChange(undefined, config, true),
    });
  }
  return comp;
}

describe('QueryBuilderComponent (W5B1-D10 / T3_ts_dui-S20-21 & T3_ts_dui-S20-22)', () => {
  const sampleConfig: QueryBuilderConfig = {
    entities: {
      user: { name: 'User', value: 'user' },
      order: { name: 'Order', value: 'order' },
      emptyEntity: { name: 'EmptyEntity', value: 'emptyEntity' },
    },
    fields: {
      username: { name: 'Username', type: 'string', entity: 'user' },
      status: {
        name: 'Status',
        type: 'category',
        entity: 'order',
        options: [{ name: 'Open', value: 'open' }],
      },
    },
  };

  it('S20-21 negative: EntityContext.onChange works with 2 arguments and evicts old rule from all 5 context caches', () => {
    const comp = createQueryBuilder(sampleConfig);
    const initialRule: Rule = { entity: 'user', field: 'username', operator: '=', value: 'alice' };
    comp.data = { condition: 'and', rules: [initialRule] };

    // Populate all 5 context caches for initialRule
    const entityCtx = comp.getEntityContext(initialRule);
    comp.getFieldContext(initialRule);
    comp.getOperatorContext(initialRule);
    comp.getInputContext(initialRule);
    comp.getRemoveButtonContext(initialRule);

    // Call using exact 2-arg EntityContext contract: onChange(entityValue, rule)
    expect(() => entityCtx.onChange('order', initialRule)).not.toThrow();

    const updatedRule = comp.data.rules[0] as Rule;
    expect(updatedRule).not.toBe(initialRule);
    expect(updatedRule.entity).toBe('order');
    expect(updatedRule.field).toBe('status');
    expect(updatedRule.operator).toBe('=');

    // Old rule must be evicted from all 5 Map caches
    const inputCache = Reflect.get(comp, 'inputContextCache') as Map<Rule, unknown>;
    const operatorCache = Reflect.get(comp, 'operatorContextCache') as Map<Rule, unknown>;
    const fieldCache = Reflect.get(comp, 'fieldContextCache') as Map<Rule, unknown>;
    const entityCache = Reflect.get(comp, 'entityContextCache') as Map<Rule, unknown>;
    const removeCache = Reflect.get(comp, 'removeButtonContextCache') as Map<Rule, unknown>;

    expect(inputCache.has(initialRule)).toBe(false);
    expect(operatorCache.has(initialRule)).toBe(false);
    expect(fieldCache.has(initialRule)).toBe(false);
    expect(entityCache.has(initialRule)).toBe(false);
    expect(removeCache.has(initialRule)).toBe(false);
  });

  it('S20-21 positive: changeEntity still works with explicit 4 arguments (default template path)', () => {
    const comp = createQueryBuilder(sampleConfig);
    const rule: Rule = { entity: 'user', field: 'username', operator: '=', value: 'bob' };
    comp.data = { condition: 'and', rules: [rule] };

    comp.changeEntity('order', rule, 0, comp.data);

    const updatedRule = comp.data.rules[0] as Rule;
    expect(updatedRule.entity).toBe('order');
    expect(updatedRule.field).toBe('status');
    expect(updatedRule.operator).toBe('=');
  });

  it('S20-22 negative: switching to entity with no default field safely yields empty operators/options and null inputType', () => {
    const comp = createQueryBuilder(sampleConfig);
    const rule: Rule = { entity: 'user', field: 'username', operator: '=', value: 'alice' };
    comp.data = { condition: 'and', rules: [rule] };

    comp.getEntityContext(rule).onChange('emptyEntity', rule);

    const updatedRule = comp.data.rules[0] as Rule;
    expect(updatedRule.field).toBeUndefined();

    expect(() => comp.getOperators(updatedRule.field)).not.toThrow();
    expect(comp.getOperators(updatedRule.field)).toEqual([]);
    expect(() => comp.getInputType(updatedRule.field, updatedRule.operator)).not.toThrow();
    expect(comp.getInputType(updatedRule.field, updatedRule.operator)).toBeNull();
    expect(() => comp.getOptions(updatedRule.field)).not.toThrow();
    expect(comp.getOptions(updatedRule.field)).toEqual([]);
    expect(() => comp.getInputContext(updatedRule)).not.toThrow();
  });

  it('S20-22 negative: ngOnChanges handles missing config.fields and addRule safely no-ops when fields are empty', () => {
    const comp = createQueryBuilder();
    comp.config = {} as QueryBuilderConfig;
    expect(() =>
      comp.ngOnChanges({
        config: new SimpleChange(undefined, comp.config, true),
      }),
    ).not.toThrow();
    expect(comp.fields).toEqual([]);

    expect(() => comp.addRule()).not.toThrow();
    expect(comp.data.rules.length).toBe(0);

    // Null config fallback
    comp.config = null;
    expect(() =>
      comp.ngOnChanges({
        config: new SimpleChange({}, null, false),
      }),
    ).not.toThrow();
    expect(comp.fields).toEqual([]);
  });

  it('S20-22 positive: valid fields compute operators, inputType, options, and addRule normally', () => {
    const comp = createQueryBuilder(sampleConfig);

    expect(comp.getOperators('username')).toEqual(['=', '!=', 'contains', 'like']);
    expect(comp.getInputType('username', '=')).toBe('string');
    expect(comp.getInputType('status', 'in')).toBe('multiselect');
    expect(comp.getInputType('status', 'is null')).toBeNull();
    expect(comp.getOptions('status')).toEqual([{ name: 'Open', value: 'open' }]);

    comp.addRule();
    expect(comp.data.rules.length).toBe(1);
    const added = comp.data.rules[0] as Rule;
    expect(added.field).toBe('username');
    expect(added.operator).toBe('=');
  });
});

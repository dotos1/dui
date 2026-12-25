import { Subject } from 'rxjs';
import { DynamicWindowConfig } from '../interfaces';
import { ɵMergeConfigs } from './configs-merger.helper';

class CustomTitleBarComponent {
  static readonly marker = 'title-bar';
}

class CustomBusinessModel {
  constructor(public readonly code: string) {}
  describe(): string {
    return `model:${this.code}`;
  }
}

describe('ɵMergeConfigs (W5B1-D10 / T3_ts_dui-S22-01)', () => {
  it('negative: preserves component class constructors like titleBarCustomContent instead of spreading to {}', () => {
    const shared: DynamicWindowConfig = { title: 'Shared' };
    const updated: DynamicWindowConfig = { titleBarCustomContent: CustomTitleBarComponent };

    const merged = ɵMergeConfigs(updated, shared);
    expect(merged.titleBarCustomContent).toBe(CustomTitleBarComponent);
    expect(typeof merged.titleBarCustomContent).toBe('function');
  });

  it('negative: preserves class instances (Date, Map, Subject, custom classes) with prototype intact', () => {
    const createdAt = new Date('2026-01-01T00:00:00Z');
    const bus = new Subject<string>();
    const model = new CustomBusinessModel('W-42');
    const mapInstance = new Map<string, number>([['a', 1]]);

    const merged = ɵMergeConfigs(
      {
        data: model,
        route: bus,
        moduleRef: mapInstance,
        params: createdAt,
      },
      {
        data: { fallback: true },
        title: 'Base',
      },
    );

    expect(merged.data).toBe(model);
    expect(merged.data instanceof CustomBusinessModel).toBe(true);
    expect((merged.data as CustomBusinessModel).describe()).toBe('model:W-42');
    expect(merged.route).toBe(bus);
    expect(merged.moduleRef).toBe(mapInstance);
    expect(merged.params).toBe(createdAt);
    expect(merged.params instanceof Date).toBe(true);
  });

  it('negative: does not spread string or array styleClass into indexed object when shared.styleClass is an object', () => {
    const shared: DynamicWindowConfig = {
      styleClass: { 'shared-cls': true },
      titleBarStyleClass: { 'bar-cls': true },
    };
    const updated: DynamicWindowConfig = {
      styleClass: 'custom-window',
      titleBarStyleClass: ['tb-a', 'tb-b'],
    };

    const merged = ɵMergeConfigs(updated, shared);
    expect(merged.styleClass).toBe('custom-window');
    expect(merged.titleBarStyleClass).toEqual(['tb-a', 'tb-b']);
  });

  it('negative: filters prototype-pollution keys (__proto__, constructor, prototype)', () => {
    const malicious = JSON.parse(
      '{"__proto__":{"polluted":true},"style":{"__proto__":{"nestedPolluted":true},"color":"blue"}}',
    ) as DynamicWindowConfig;
    const shared: DynamicWindowConfig = { style: { background: 'white' } };

    const merged = ɵMergeConfigs(malicious, shared);
    expect(Reflect.get(Object.prototype, 'polluted')).toBeUndefined();
    expect(Reflect.get(Object.prototype, 'nestedPolluted')).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(merged, '__proto__')).toBe(false);
    expect(merged.style).toEqual({ background: 'white', color: 'blue' });
  });

  it('positive: shallow-merges matching plain objects and preserves falsy primitive overrides', () => {
    const shared: DynamicWindowConfig = {
      title: 'Default',
      isAllowClose: true,
      width: 400,
      style: { color: 'red', zIndex: 10 },
      fullscreenOffset: { top: '0px', bottom: '0px', left: '0px', right: '0px' },
    };
    const updated: DynamicWindowConfig = {
      title: '',
      isAllowClose: false,
      width: 0,
      style: { color: 'green' },
      fullscreenOffset: { top: '48px' },
    };

    const merged = ɵMergeConfigs(updated, shared);
    expect(merged.title).toBe('');
    expect(merged.isAllowClose).toBe(false);
    expect(merged.width).toBe(0);
    expect(merged.style).toEqual({ color: 'green', zIndex: 10 });
    expect(merged.fullscreenOffset).toEqual({
      top: '48px',
      bottom: '0px',
      left: '0px',
      right: '0px',
    });
  });
});

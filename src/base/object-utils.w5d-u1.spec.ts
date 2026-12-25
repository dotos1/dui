/**
 * @fileoverview Regression tests for ObjectUtils.getValue, resolve, and copyDeep (T3_ts_dui-S01-06).
 * @zh ObjectUtils.getValue、resolve 与 copyDeep 空值/内建类型/原型污染/循环引用回归测试（T3_ts_dui-S01-06）。
 */

import { ObjectUtils } from './object-utils';

describe('ObjectUtils null-safety and copyDeep hardening (T3_ts_dui-S01-06)', () => {
  describe('getValue', () => {
    it('reads nested properties, leaf null/falsy values, and literal dotted keys', () => {
      const data = {
        user: { name: 'alice', age: 0, active: false, empty: '', note: null },
        'a.b': 'dotted-value',
      };

      expect(ObjectUtils.getValue(data, 'user.name')).toBe('alice');
      expect(ObjectUtils.getValue(data, 'user.age')).toBe(0);
      expect(ObjectUtils.getValue(data, 'user.active')).toBe(false);
      expect(ObjectUtils.getValue(data, 'user.empty')).toBe('');
      expect(ObjectUtils.getValue(data, 'user.note')).toBeNull();
      expect(ObjectUtils.getValue(data, 'a.b')).toBe('dotted-value');
    });

    it('returns undefined without throwing when encountering null intermediate nodes or primitive sources', () => {
      expect(() => ObjectUtils.getValue({ a: null }, 'a.b')).not.toThrow();
      expect(ObjectUtils.getValue({ a: null }, 'a.b')).toBeUndefined();

      expect(() => ObjectUtils.getValue({ a: { b: null } }, 'a.b.c.d')).not.toThrow();
      expect(ObjectUtils.getValue({ a: { b: null } }, 'a.b.c.d')).toBeUndefined();

      expect(ObjectUtils.getValue({ a: null, 'a.b': 42 }, 'a.b')).toBe(42);
      expect(ObjectUtils.getValue(null, 'a.b')).toBeUndefined();
      expect(ObjectUtils.getValue(undefined, 'a.b')).toBeUndefined();
      expect(ObjectUtils.getValue('primitive', 'length')).toBeUndefined();
      expect(ObjectUtils.getValue(123, 'a')).toBeUndefined();
    });
  });

  describe('resolve', () => {
    it('resolves dotted and bracket array paths including leaf null values', () => {
      const data = {
        items: [{ title: 'first', meta: null }],
      };

      expect(ObjectUtils.resolve(data, 'items[0].title')).toBe('first');
      expect(ObjectUtils.resolve(data, 'items[0].meta')).toBeNull();
    });

    it('returns undefined without throwing when intermediate node or root is null or primitive', () => {
      expect(() => ObjectUtils.resolve({ a: null }, 'a.b')).not.toThrow();
      expect(ObjectUtils.resolve({ a: null }, 'a.b')).toBeUndefined();

      expect(() => ObjectUtils.resolve({ items: [null] }, 'items[0].title')).not.toThrow();
      expect(ObjectUtils.resolve({ items: [null] }, 'items[0].title')).toBeUndefined();

      const nullRoot: object = JSON.parse('null');
      expect(() => ObjectUtils.resolve(nullRoot, 'a.b')).not.toThrow();
      expect(ObjectUtils.resolve(nullRoot, 'a.b')).toBeUndefined();
      expect(ObjectUtils.resolve({ a: 42 }, 'a.b')).toBeUndefined();
    });
  });

  describe('copyDeep', () => {
    it('preserves null, undefined, primitives, Date, and RegExp instances with full independence', () => {
      expect(ObjectUtils.copyDeep(null)).toBeNull();
      expect(ObjectUtils.copyDeep(undefined)).toBeUndefined();
      expect(ObjectUtils.copyDeep(42)).toBe(42);
      expect(ObjectUtils.copyDeep('hello')).toBe('hello');
      expect(ObjectUtils.copyDeep(false)).toBe(false);

      const originalDate = new Date('2026-12-25T10:20:30.000Z');
      const originalRegex = /abc\d+/gi;
      originalRegex.lastIndex = 3;

      const source = {
        createdAt: originalDate,
        pattern: originalRegex,
        nested: { tags: ['a', 'b'], empty: null },
      };

      const cloned = ObjectUtils.copyDeep(source);

      expect(cloned).not.toBe(source);
      expect(cloned.createdAt).toBeInstanceOf(Date);
      expect(cloned.createdAt).not.toBe(originalDate);
      expect(cloned.createdAt.getTime()).toBe(originalDate.getTime());

      expect(cloned.pattern).toBeInstanceOf(RegExp);
      expect(cloned.pattern).not.toBe(originalRegex);
      expect(cloned.pattern.source).toBe(originalRegex.source);
      expect(cloned.pattern.flags).toBe(originalRegex.flags);
      expect(cloned.pattern.lastIndex).toBe(3);

      cloned.nested.tags.push('c');
      expect(source.nested.tags).toEqual(['a', 'b']);
      expect(cloned.nested.empty).toBeNull();
    });

    it('filters prototype pollution keys (__proto__, constructor, prototype)', () => {
      const payload: Record<string, unknown> = JSON.parse(
        '{"__proto__":{"polluted":"yes"},"constructor":{"bad":1},"prototype":{"evil":2},"safe":{"v":1}}'
      );

      const cloned = ObjectUtils.copyDeep(payload);

      expect(cloned['safe']).toEqual({ v: 1 });
      expect(Object.prototype.hasOwnProperty.call(cloned, '__proto__')).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(cloned, 'constructor')).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(cloned, 'prototype')).toBe(false);
      expect(({} as Record<string, unknown>)['polluted']).toBeUndefined();
    });

    it('handles circular references in objects and arrays without stack overflow', () => {
      interface NodeObj {
        name: string;
        self?: NodeObj;
        children: unknown[];
      }

      const node: NodeObj = { name: 'root', children: [] };
      node.self = node;
      node.children.push(node);

      const cloned = ObjectUtils.copyDeep(node);

      expect(cloned).not.toBe(node);
      expect(cloned.name).toBe('root');
      expect(cloned.self).toBe(cloned);
      expect(cloned.children).not.toBe(node.children);
      expect(cloned.children[0]).toBe(cloned);
    });
  });
});

/**
 * @fileoverview Regression tests for Wave 5D dui-u3 S10-12: JwtHelperService non-array roles safety.
 * @zh Wave 5D dui-u3 S10-12 回归测试：验证 `JwtHelperService` 在 JWT 缺少 `roles` 数组或类型异常时安全返回空数组且不抛出 TypeError。
 */

import { LocalStorageService } from '@dotos1/dui/core/storage';
import { JwtHelperService } from './jwt-helper.service';

function encodeJwtPayload(payload: Record<string, unknown>): string {
  const base64url = (obj: Record<string, unknown>): string =>
    btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${base64url({ alg: 'none' })}.${base64url(payload)}.sig`;
}

describe('JwtHelperService non-array roles guard (W5D dui-u3 S10-12)', () => {
  let store: Record<string, string>;
  let service: JwtHelperService;

  beforeEach(() => {
    store = {};
    const storage: LocalStorageService = Object.create(LocalStorageService.prototype);
    storage.get = <T>(key: string): T => store[key] as T;
    service = new JwtHelperService(storage);
  });

  it('positive: 标准包含 roles 数组的 JWT 正常返回角色并匹配权限', () => {
    store[JwtHelperService.USER_ACCESS_TOKEN] = encodeJwtPayload({
      realm_access: { roles: ['admin', 'auditor'] },
      resource_access: {
        erp: { roles: ['editor', 'viewer'] },
      },
    });

    expect(service.getRealmRoles()).toEqual(['admin', 'auditor']);
    expect(service.hasRealmRole('auditor')).toBe(true);
    expect(service.hasRealmRole('guest')).toBe(false);
    expect(service.getClientRoles('erp')).toEqual(['editor', 'viewer']);
    expect(service.hasClientRole('erp', 'editor')).toBe(true);
    expect(service.hasRealmRolesForClientRole('erp', ['viewer'])).toBe(true);
  });

  it('negative: realm_access 存在但缺少 roles 或 roles 为 null/非数组时返回 [] 且 hasRealmRole 不抛 TypeError', () => {
    const cases: Array<Record<string, unknown>> = [
      { realm_access: {} },
      { realm_access: { roles: null } },
      { realm_access: { roles: 'admin' } },
      { realm_access: { roles: { admin: true } } },
      { realm_access: 'malformed' },
      { realm_access: null },
    ];

    for (const payload of cases) {
      store[JwtHelperService.USER_ACCESS_TOKEN] = encodeJwtPayload(payload);
      expect(service.getRealmRoles()).toEqual([]);
      expect(() => service.hasRealmRole('admin')).not.toThrow();
      expect(service.hasRealmRole('admin')).toBe(false);
      expect(() => service.hasRealmRoles(['admin', 'user'])).not.toThrow();
      expect(service.hasRealmRoles(['admin', 'user'])).toBe(false);
    }
  });

  it('negative: resource_access[client] 存在但缺少 roles 或 roles 非数组时返回 [] 且 hasClientRole 不抛 TypeError', () => {
    const cases: Array<Record<string, unknown>> = [
      { resource_access: { app: {} } },
      { resource_access: { app: { roles: null } } },
      { resource_access: { app: { roles: 'editor' } } },
      { resource_access: { app: { roles: 123 } } },
      { resource_access: { app: 'invalid-client-node' } },
      { resource_access: 'invalid-root' },
    ];

    for (const payload of cases) {
      store[JwtHelperService.USER_ACCESS_TOKEN] = encodeJwtPayload(payload);
      expect(service.getClientRoles('app')).toEqual([]);
      expect(() => service.hasClientRole('app', 'editor')).not.toThrow();
      expect(service.hasClientRole('app', 'editor')).toBe(false);
      expect(() => service.hasRealmRolesForClientRole('app', ['editor'])).not.toThrow();
      expect(service.hasRealmRolesForClientRole('app', ['editor'])).toBe(false);
    }
  });
});

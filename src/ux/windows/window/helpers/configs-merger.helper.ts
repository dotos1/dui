/**
 * @fileoverview Module `src/ux/windows/window/helpers/configs-merger.helper.ts` providing configs merger helper definitions and implementation.
 * @zh 模块文件 `src/ux/windows/window/helpers/configs-merger.helper.ts`，提供配置merger辅助工具相关的定义与实现。
 */

import { DynamicWindowConfig } from '../interfaces';

const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Checks whether a value is a plain object (excluding functions, arrays, null, and class instances).
 * @zh 判断值是否为纯对象（排除函数、数组、null 及自定义类实例）。
 * @param value - Value to check (`unknown`) / 待检查的值（`unknown`）
 * @returns Whether value is a plain object (`boolean`) / 是否为纯对象（`boolean`）
 */
function isPlainObject(value: unknown): value is Record<string, unknown> {
    if (value === null || typeof value !== 'object') {
        return false;
    }
    const proto: unknown = Object.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
}

/**
 * Shallow-merges two plain objects while filtering prototype-pollution keys.
 * @zh 浅合并两个纯对象并过滤原型污染键。
 * @param sharedObj - Base plain object (`Record<string, unknown>`) / 基础纯对象（`Record<string, unknown>`）
 * @param updatedObj - Override plain object (`Record<string, unknown>`) / 覆盖纯对象（`Record<string, unknown>`）
 * @returns Merged plain object (`Record<string, unknown>`) / 合并后的纯对象（`Record<string, unknown>`）
 */
function mergePlainObjects(
    sharedObj: Record<string, unknown>,
    updatedObj: Record<string, unknown>
): Record<string, unknown> {
    const merged: Record<string, unknown> = {};
    for (const key of Object.keys(sharedObj)) {
        if (!UNSAFE_KEYS.has(key)) {
            merged[key] = sharedObj[key];
        }
    }
    for (const key of Object.keys(updatedObj)) {
        if (!UNSAFE_KEYS.has(key)) {
            merged[key] = updatedObj[key];
        }
    }
    return merged;
}

/**
 * Executes `ɵMergeConfigs` to handle ɵmerge configs.
 * @internal
 * @zh 执行 `ɵMergeConfigs`，用于ɵMerge配置。
 */
export function ɵMergeConfigs(
    updated: DynamicWindowConfig,
    shared: DynamicWindowConfig
): DynamicWindowConfig {
    const safeShared: DynamicWindowConfig = shared ?? {};
    const safeUpdated: DynamicWindowConfig = updated ?? {};
    const result: DynamicWindowConfig = {};

    for (const key of Object.keys({ ...safeShared, ...safeUpdated })) {
        if (UNSAFE_KEYS.has(key)) {
            continue;
        }
        const sharedValue: unknown = safeShared[key];
        const updatedValue: unknown = safeUpdated[key];

        if (isPlainObject(updatedValue) && isPlainObject(sharedValue)) {
            result[key] = mergePlainObjects(sharedValue, updatedValue);
        } else {
            result[key] = updatedValue ?? sharedValue;
        }
    }

    return result;
}

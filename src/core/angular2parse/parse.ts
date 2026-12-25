/**
 * @fileoverview Module `src/core/angular2parse/parse.ts` providing parse definitions and implementation.
 * @zh 模块文件 `src/core/angular2parse/parse.ts`，提供解析相关的定义与实现。
 */

import { Inject, Injectable, InjectionToken, Optional } from '@angular/core';
import { Parser, Lexer, ASTWithSource } from './angular';
import { ParseVisitorResolver, ParseVisitorCompiler } from './visitors';

/**
 * Angular dependency-injection token `PIPES_CONFIG` for providing pipes config.
 * @zh Angular 依赖注入令牌 `PIPES_CONFIG`，用于提供与注入管道配置。
 */
export const PIPES_CONFIG = new InjectionToken('PipesConfig');

/**
 * Interface `PipesConfig` defining the contract and properties for pipes config.
 * @zh 接口 `PipesConfig`，定义管道配置的数据结构契约与属性规范。
 */
export interface PipesConfig {
  /**
   * Property `pipeName` (`string`) storing pipe name.
   * @zh 属性 `pipeName`（类型：`string`），用于存储或配置管道名称。
   */
  pipeName: string;
  /**
   * Property `pipeInstance` (`any`) storing pipe instance.
   * @zh 属性 `pipeInstance`（类型：`any`），用于存储或配置管道实例。
   */
  pipeInstance;
}

/**
 * Injectable Angular service `Parse` managing parse state and operations in `src/core/angular2parse`.
 * @zh 可注入的 Angular 服务 `Parse`，管理 `src/core/angular2parse` 中的解析状态与业务操作。
 */
@Injectable({providedIn: 'root'})
export class Parse {
  /**
   * Property `_parser` (`Parser`) storing parser (default: `new Parser(new Lexer())`).
   * @zh 属性 `_parser`（类型：`Parser`），用于存储或配置解析器（默认值：`new Parser(new Lexer())`）。
   */
  private _parser: Parser = new Parser(new Lexer());
  /**
   * Property `_pipesCache` (`Map<string, unknown>`) storing pipes cache (default: `new Map<string, any>()`).
   * @zh 属性 `_pipesCache`（类型：`Map<string, unknown>`），用于存储或配置管道缓存（默认值：`new Map<string, any>()`）。
   */
  private _pipesCache = new Map<string, unknown>();
  /**
   * Property `MAX_CACHE_SIZE` (`number`) storing maximum LRU entries per expression cache (default: `500`).
   * @zh 属性 `MAX_CACHE_SIZE`（类型：`number`），每个表达式缓存的最大 LRU 容量（默认值：`500`）。
   */
  static readonly MAX_CACHE_SIZE: number = 500;

  /**
   * Property `_maxCacheSize` (`number`) storing max cache size (default: `Parse.MAX_CACHE_SIZE`).
   * @zh 属性 `_maxCacheSize`（类型：`number`），用于存储或配置最大缓存容量（默认值：`Parse.MAX_CACHE_SIZE`）。
   */
  private readonly _maxCacheSize: number = Parse.MAX_CACHE_SIZE;

  /**
   * Property `_evalCache` (`Map<string, Function>`) storing eval cache (default: `new Map<string, Function>()`).
   * @zh 属性 `_evalCache`（类型：`Map<string, Function>`），用于存储或配置eval缓存（默认值：`new Map<string, Function>()`）。
   */
  private _evalCache: Map<string, Function> = new Map<string, Function>();
  /**
   * Property `_calcCache` (`Map<string, Function>`) storing calc cache (default: `new Map<string, Function>()`).
   * @zh 属性 `_calcCache`（类型：`Map<string, Function>`），用于存储或配置计算缓存（默认值：`new Map<string, Function>()`）。
   */
  private _calcCache: Map<string, Function> = new Map<string, Function>();

  /**
   * Used to dependency inject the Angular 2 parser.

   * @zh 创建 `Parse` 实例，并初始化其依赖项与内部状态。
   */

  constructor(@Optional() @Inject(PIPES_CONFIG) pipesConfigs: PipesConfig[][]) {
    if (pipesConfigs && pipesConfigs.length) {
      pipesConfigs
        .filter(pipes => pipes && pipes.length)
        .forEach(pipes => pipes.forEach((pipeData) => this._pipesCache.set(pipeData.pipeName, pipeData.pipeInstance)));
    }
  }

  /**
   * Executes `_getFromCache` to read an entry and refresh its LRU recency.
   * @zh 执行 `_getFromCache`，从缓存读取并刷新 LRU 访问顺序。
   * @param cache - cache parameter (`Map<string, Function>`) / 缓存映射参数（`Map<string, Function>`）
   * @param key - key parameter (`string`) / 键参数（`string`）
   * @returns Result of type `Function` / 类型为 `Function` 的返回值
   */
  private _getFromCache(cache: Map<string, Function>, key: string): Function | undefined {
    if (!cache.has(key)) {
      return undefined;
    }
    const cached = cache.get(key);
    cache.delete(key);
    cache.set(key, cached);
    return cached;
  }

  /**
   * Executes `_setCache` to write an entry with bounded LRU eviction.
   * @zh 执行 `_setCache`，以有界 LRU 策略写入缓存并在超限时淘汰最久未用项。
   * @param cache - cache parameter (`Map<string, Function>`) / 缓存映射参数（`Map<string, Function>`）
   * @param key - key parameter (`string`) / 键参数（`string`）
   * @param value - value parameter (`Function`) / 值参数（`Function`）
   */
  private _setCache(cache: Map<string, Function>, key: string, value: Function): void {
    if (cache.has(key)) {
      cache.delete(key);
    } else if (cache.size >= this._maxCacheSize) {
      const oldestKey: string | undefined = cache.keys().next().value;
      if (oldestKey !== undefined) {
        cache.delete(oldestKey);
      }
    }
    cache.set(key, value);
  }

  /**
   * Executes `eval` to handle eval.
   * @zh 执行 `eval`，用于求值。
   * @param expression - expression parameter (`string`) / 表达式参数（`string`）
   * @returns Result of type `Function` / 类型为 `Function` 的返回值
   */
  eval(expression: string): Function {
    const cached = this._getFromCache(this._evalCache, expression);
    if (cached) {
      return cached;
    }

    const visitor = new ParseVisitorCompiler();

    let ast: ASTWithSource = this._parser.parseInterpolation(expression, 'Parse');

    if (!ast) {
      ast = this._parser.parseBinding(expression, 'Parse');
    }

    const fnBody = ast.visit(visitor);
    const pipesCache = this._pipesCache;
    const getFn = new Function('context', 'pipesCache', `return ${fnBody};`);

    const evalParse = function evalParse(context) {
      return getFn(context, pipesCache);
    };

    this._setCache(this._evalCache, expression, evalParse);

    return evalParse;
  }

  /**
   * Executes `calc` to handle calc.
   * @zh 执行 `calc`，用于计算。
   * @param expression - expression parameter (`string`) / 表达式参数（`string`）
   * @returns Result of type `Function` / 类型为 `Function` 的返回值
   */
  calc(expression: string): Function {
    const cached = this._getFromCache(this._calcCache, expression);
    if (cached) {
      return cached;
    }

    const visitor = new ParseVisitorResolver(this._pipesCache);

    let ast: ASTWithSource = this._parser.parseInterpolation(expression, 'Parse');

    if (!ast) {
      ast = this._parser.parseBinding(expression, 'Parse');
    }

    const calcParse = function calcParse(context) {
      return ast.visit(visitor, context);
    };

    this._setCache(this._calcCache, expression, calcParse);

    return calcParse;
  }
}

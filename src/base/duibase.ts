/**
 * @fileoverview Module `src/base/duibase.ts` providing duibase definitions and implementation.
 * @zh 模块文件 `src/base/duibase.ts`，提供duibase相关的定义与实现。
 */

import { reflectComponentType, Type } from '@angular/core';
import { clone, each, isArray, isFunction, isNull, isObjectLike, isUndefined } from 'lodash-es';
import { isBlankString, isNullOrUndefined } from '../base';

/**
 * Interface `DuiComponentDescriptor` defining metadata for a registered DUI dynamic component.
 * @zh 接口 `DuiComponentDescriptor`，定义已注册的 DUI 动态组件元数据契约与属性规范。
 */
export interface DuiComponentDescriptor<T = unknown> {
  /**
   * Property `selector` (`string`) storing selector.
   * @zh 属性 `selector`（类型：`string`），用于存储或配置组件选择器。
   */
  selector: string;
  /**
   * Property `componentType` (`Type<T>`) storing component type.
   * @zh 属性 `componentType`（类型：`Type<T>`），用于存储或配置组件类型。
   */
  componentType: Type<T>;
  /**
   * Property `inputs` (`readonly { propName: string; templateName: string; }[]`) storing inputs.
   * @zh 属性 `inputs`（类型：`readonly { propName: string; templateName: string; }[]`），用于存储或配置输入属性列表。
   */
  inputs: ReadonlyArray<{ propName: string; templateName: string }>;
  /**
   * Property `outputs` (`readonly { propName: string; templateName: string; }[]`) storing outputs.
   * @zh 属性 `outputs`（类型：`readonly { propName: string; templateName: string; }[]`），用于存储或配置输出事件列表。
   */
  outputs: ReadonlyArray<{ propName: string; templateName: string }>;
}

/**
 * Property names blocked from expression read/write access to prevent prototype pollution and DOM/Angular escape.
 * @zh 表达式读写禁止访问的属性名集合，用于阻止原型链污染与 DOM/Angular 逃逸。
 */
const BLOCKED_EXPR_PROPERTIES = new Set<string>(
  '__proto__ prototype constructor __defineGetter__ __defineSetter__ __lookupGetter__ __lookupSetter__ ownerDocument defaultView window document globalThis self top frames opener location localStorage sessionStorage indexedDB cookie injector __ngContext__ _lView _tView nativeElement viewContainerRef elementRef'.split(' '),
);

/**
 * Identifiers forbidden in restricted expressions.
 * @zh 受限表达式中禁止使用的标识符集合。
 */
const BLOCKED_EXPR_IDENTIFIERS = new Set<string>(
  'window document globalThis self top frames opener localStorage sessionStorage indexedDB eval Function constructor __proto__ prototype fetch XMLHttpRequest WebSocket importScripts process require module exports location navigator history alert confirm prompt'.split(' '),
);

/**
 * Reserved JavaScript keywords disallowed as identifiers in restricted expressions.
 * @zh 受限表达式中禁止作为标识符使用的 JavaScript 保留关键字集合。
 */
const RESERVED_EXPR_KEYWORDS = new Set<string>(
  'var let const function class new return throw try catch finally if else for while do switch case break continue delete void in instanceof with debugger import export await async yield super'.split(' '),
);

/**
 * Whitelisted safe pure global functions callable in restricted expressions.
 * @zh 受限表达式允许调用的安全纯全局函数白名单。
 */
const SAFE_EXPR_GLOBAL_FUNCTIONS = new Map<string, (...args: unknown[]) => unknown>([
  ['Number', (v?: unknown): number => (v === undefined ? 0 : Number(v))],
  ['String', (v?: unknown): string => (v === undefined ? '' : String(v))],
  ['Boolean', (v?: unknown): boolean => Boolean(v)],
  ['parseInt', (v?: unknown, radix?: unknown): number => parseInt(String(v), radix === undefined ? undefined : Number(radix))],
  ['parseFloat', (v?: unknown): number => parseFloat(String(v))],
  ['isNaN', (v?: unknown): boolean => isNaN(Number(v))],
  ['isFinite', (v?: unknown): boolean => isFinite(Number(v))],
]);

/**
 * Whitelisted safe Math methods callable in restricted expressions.
 * @zh 受限表达式允许调用的安全 Math 方法白名单。
 */
const SAFE_EXPR_MATH_METHODS = new Map<string, (...args: number[]) => number>([
  ['abs', Math.abs],
  ['ceil', Math.ceil],
  ['floor', Math.floor],
  ['round', Math.round],
  ['trunc', Math.trunc],
  ['sign', Math.sign],
  ['sqrt', Math.sqrt],
  ['pow', Math.pow],
  ['max', Math.max],
  ['min', Math.min],
]);

/**
 * Whitelisted safe Math constants readable in restricted expressions.
 * @zh 受限表达式允许读取的安全 Math 常量白名单。
 */
const SAFE_EXPR_MATH_CONSTANTS = new Map<string, number>([
  ['PI', Math.PI],
  ['E', Math.E],
]);

/**
 * Whitelisted safe string methods invoked without dynamic prototype lookup casts.
 * @zh 受限表达式允许调用的安全字符串方法分发表。
 */
const SAFE_EXPR_STRING_DISPATCH = new Map<string, (receiver: string, args: unknown[]) => unknown>([
  ['trim', (s: string): string => s.trim()],
  ['toLowerCase', (s: string): string => s.toLowerCase()],
  ['toUpperCase', (s: string): string => s.toUpperCase()],
  ['startsWith', (s: string, a: unknown[]): boolean => s.startsWith(String(a[0]), a[1] === undefined ? undefined : Number(a[1]))],
  ['endsWith', (s: string, a: unknown[]): boolean => s.endsWith(String(a[0]), a[1] === undefined ? undefined : Number(a[1]))],
  ['includes', (s: string, a: unknown[]): boolean => s.includes(String(a[0]), a[1] === undefined ? undefined : Number(a[1]))],
  ['indexOf', (s: string, a: unknown[]): number => s.indexOf(String(a[0]), a[1] === undefined ? undefined : Number(a[1]))],
  ['lastIndexOf', (s: string, a: unknown[]): number => s.lastIndexOf(String(a[0]), a[1] === undefined ? undefined : Number(a[1]))],
  ['slice', (s: string, a: unknown[]): string => s.slice(a[0] === undefined ? undefined : Number(a[0]), a[1] === undefined ? undefined : Number(a[1]))],
  ['substring', (s: string, a: unknown[]): string => s.substring(Number(a[0]), a[1] === undefined ? undefined : Number(a[1]))],
  ['split', (s: string, a: unknown[]): string[] => s.split(String(a[0]), a[1] === undefined ? undefined : Number(a[1]))],
]);

/**
 * Whitelisted safe array methods invoked without dynamic prototype lookup casts.
 * @zh 受限表达式允许调用的安全数组方法分发表。
 */
const SAFE_EXPR_ARRAY_DISPATCH = new Map<string, (receiver: unknown[], args: unknown[]) => unknown>([
  ['includes', (arr: unknown[], a: unknown[]): boolean => arr.includes(a[0], a[1] === undefined ? undefined : Number(a[1]))],
  ['indexOf', (arr: unknown[], a: unknown[]): number => arr.indexOf(a[0], a[1] === undefined ? undefined : Number(a[1]))],
  ['lastIndexOf', (arr: unknown[], a: unknown[]): number => (a[1] === undefined ? arr.lastIndexOf(a[0]) : arr.lastIndexOf(a[0], Number(a[1])))],
  ['join', (arr: unknown[], a: unknown[]): string => arr.join(a[0] === undefined ? undefined : String(a[0]))],
]);

/**
 * Whitelisted safe number methods invoked without dynamic prototype lookup casts.
 * @zh 受限表达式允许调用的安全数值方法分发表。
 */
const SAFE_EXPR_NUMBER_DISPATCH = new Map<string, (receiver: number, args: unknown[]) => unknown>([
  ['toFixed', (n: number, a: unknown[]): string => n.toFixed(a[0] === undefined ? undefined : Number(a[0]))],
]);

/**
 * Regex validating a strict JavaScript identifier.
 * @zh 校验合法 JavaScript 标识符的正则表达式。
 */
const SAFE_IDENT_RE = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

/**
 * Regex validating a strict multi-segment dotted property path.
 * @zh 校验严格多段点分属性路径的正则表达式。
 */
const SAFE_DOTTED_PATH_RE = /^[A-Za-z_$][A-Za-z0-9_$]*(?:\.[A-Za-z_$][A-Za-z0-9_$]*)+$/;

/**
 * Maximum allowed expression source length.
 * @zh 受限表达式允许的最大源码长度。
 */
const MAX_SAFE_EXPR_LENGTH = 2048;

/**
 * Maximum allowed AST nesting depth.
 * @zh 受限表达式允许的最大语法树嵌套深度。
 */
const MAX_SAFE_EXPR_DEPTH = 64;

/**
 * Maximum evaluation steps per expression execution.
 * @zh 单次受限表达式求值允许的最大执行步数。
 */
const MAX_SAFE_EXPR_STEPS = 500;

/**
 * Internal sentinel symbol identifying the virtual `Math` namespace object.
 * @zh 标识受限表达式中虚拟 `Math` 命名空间的内部标记。
 */
const SAFE_MATH_NS = Symbol('SAFE_MATH_NS');

/**
 * Internal sentinel symbol identifying the virtual `Array` namespace object.
 * @zh 标识受限表达式中虚拟 `Array` 命名空间的内部标记。
 */
const SAFE_ARRAY_NS = Symbol('SAFE_ARRAY_NS');

type SafeExprTokenType = 'number' | 'string' | 'ident' | 'op' | 'punct' | 'eof';

interface SafeExprToken {
  type: SafeExprTokenType;
  value: string;
}

type SafeBinaryOp =
  | '||'
  | '&&'
  | '??'
  | '==='
  | '!=='
  | '=='
  | '!='
  | '<'
  | '<='
  | '>'
  | '>='
  | '+'
  | '-'
  | '*'
  | '/'
  | '%';

type SafeExprNode =
  | { kind: 'literal'; value: string | number | boolean | null | undefined }
  | { kind: 'this' }
  | { kind: 'ident'; name: string }
  | { kind: 'array'; items: SafeExprNode[] }
  | { kind: 'unary'; op: '!' | '+' | '-' | 'typeof'; arg: SafeExprNode }
  | { kind: 'binary'; op: SafeBinaryOp; left: SafeExprNode; right: SafeExprNode }
  | { kind: 'conditional'; test: SafeExprNode; consequent: SafeExprNode; alternate: SafeExprNode }
  | { kind: 'member'; object: SafeExprNode; property: string | SafeExprNode; computed: boolean; optional: boolean }
  | { kind: 'call'; callee: SafeExprNode; args: SafeExprNode[]; optional: boolean };

type SafeStmtNode =
  | { kind: 'return'; value: SafeExprNode | null }
  | { kind: 'assign'; path: string[]; value: SafeExprNode }
  | { kind: 'expr'; value: SafeExprNode };

interface SafeEvalRuntime {
  scope: Map<string, unknown>;
  thisArg: unknown;
  steps: number;
  shorted: SafeExprNode | null;
}

/**
 * Tokenizes a restricted expression string without using dynamic compilation.
 * @zh 对受限表达式进行词法切分（不使用动态编译）。
 * @param input - input parameter (`string`) / 输入表达式参数（`string`）
 * @returns Result of type `SafeExprToken[]` / 类型为 `SafeExprToken[]` 的返回值
 */
function tokenizeSafeExpr(input: string): SafeExprToken[] {
  if (input.length > MAX_SAFE_EXPR_LENGTH) {
    throw new Error('Expression exceeds maximum length');
  }
  const tokens: SafeExprToken[] = [];
  let i = 0;
  const len = input.length;

  while (i < len) {
    const ch = input[i];
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
      i++;
      continue;
    }

    // String literal
    if (ch === '\'' || ch === '"') {
      const quote = ch;
      i++;
      let out = '';
      let closed = false;
      while (i < len) {
        const c = input[i];
        if (c === '\\') {
          i++;
          if (i >= len) {
            throw new Error('Unterminated escape in string literal');
          }
          const esc = input[i];
          if (esc === 'n') {
            out += '\n';
          } else if (esc === 'r') {
            out += '\r';
          } else if (esc === 't') {
            out += '\t';
          } else if (esc === '\\' || esc === '\'' || esc === '"') {
            out += esc;
          } else if (esc === 'u' && i + 4 < len && /^[0-9a-fA-F]{4}$/.test(input.slice(i + 1, i + 5))) {
            out += String.fromCharCode(parseInt(input.slice(i + 1, i + 5), 16));
            i += 4;
          } else {
            out += esc;
          }
          i++;
          continue;
        }
        if (c === quote) {
          i++;
          closed = true;
          break;
        }
        out += c;
        i++;
      }
      if (!closed) {
        throw new Error('Unterminated string literal');
      }
      tokens.push({ type: 'string', value: out });
      continue;
    }

    // Number literal
    if ((ch >= '0' && ch <= '9') || (ch === '.' && i + 1 < len && input[i + 1] >= '0' && input[i + 1] <= '9')) {
      const start = i;
      let hasDot = ch === '.';
      i++;
      while (i < len) {
        const c = input[i];
        if (c >= '0' && c <= '9') {
          i++;
        } else if (c === '.' && !hasDot) {
          hasDot = true;
          i++;
        } else {
          break;
        }
      }
      if (i < len && (input[i] === 'e' || input[i] === 'E')) {
        i++;
        if (i < len && (input[i] === '+' || input[i] === '-')) {
          i++;
        }
        const expStart = i;
        while (i < len && input[i] >= '0' && input[i] <= '9') {
          i++;
        }
        if (i === expStart) {
          throw new Error('Invalid exponent in number literal');
        }
      }
      tokens.push({ type: 'number', value: input.slice(start, i) });
      continue;
    }

    // Identifier
    if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_' || ch === '$') {
      const start = i;
      i++;
      while (i < len) {
        const c = input[i];
        if (
          (c >= 'a' && c <= 'z')
          || (c >= 'A' && c <= 'Z')
          || (c >= '0' && c <= '9')
          || c === '_'
          || c === '$'
        ) {
          i++;
        } else {
          break;
        }
      }
      tokens.push({ type: 'ident', value: input.slice(start, i) });
      continue;
    }

    // Multi-char operators
    const three = input.slice(i, i + 3);
    if (three === '===' || three === '!==') {
      tokens.push({ type: 'op', value: three });
      i += 3;
      continue;
    }
    const two = input.slice(i, i + 2);
    if (
      two === '=='
      || two === '!='
      || two === '<='
      || two === '>='
      || two === '&&'
      || two === '||'
      || two === '??'
      || two === '?.'
    ) {
      tokens.push({ type: 'op', value: two });
      i += 2;
      continue;
    }

    if ('!+-*/%<>='.indexOf(ch) > -1) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }

    if ('?:.,()[];'.indexOf(ch) > -1) {
      tokens.push({ type: 'punct', value: ch });
      i++;
      continue;
    }

    throw new Error(`Unsupported character in expression: ${ch}`);
  }

  tokens.push({ type: 'eof', value: '' });
  return tokens;
}

/**
 * Recursive-descent parser for restricted expressions and safe statement lists.
 * @zh 用于受限表达式与安全语句列表的递归下降解析器。
 */
class SafeExprParser {
  private pos = 0;
  private depth = 0;

  constructor(
    private readonly tokens: SafeExprToken[],
    private readonly allowedArgs: Set<string>,
  ) {}

  private peek(): SafeExprToken {
    return this.tokens[this.pos];
  }

  private consume(): SafeExprToken {
    const tok = this.tokens[this.pos];
    this.pos++;
    return tok;
  }

  private match(type: SafeExprTokenType, value?: string): boolean {
    const tok = this.peek();
    if (tok.type === type && (value === undefined || tok.value === value)) {
      this.pos++;
      return true;
    }
    return false;
  }

  private expect(type: SafeExprTokenType, value?: string): SafeExprToken {
    const tok = this.peek();
    if (tok.type !== type || (value !== undefined && tok.value !== value)) {
      throw new Error(`Unexpected token "${tok.value || tok.type}"`);
    }
    this.pos++;
    return tok;
  }

  private enterDepth(): void {
    this.depth++;
    if (this.depth > MAX_SAFE_EXPR_DEPTH) {
      throw new Error('Expression nesting depth exceeded');
    }
  }

  private leaveDepth(): void {
    this.depth--;
  }

  parseSingleExpression(): SafeExprNode {
    const node = this.parseConditional();
    this.match('punct', ';');
    if (this.peek().type !== 'eof') {
      throw new Error(`Unexpected trailing token "${this.peek().value}"`);
    }
    return node;
  }

  parseStatements(): SafeStmtNode[] {
    const stmts: SafeStmtNode[] = [];
    while (this.peek().type !== 'eof') {
      while (this.match('punct', ';')) {
        // skip empty statements
      }
      if (this.peek().type === 'eof') {
        break;
      }
      if (this.peek().type === 'ident' && this.peek().value === 'return') {
        this.consume();
        if (this.peek().type === 'eof' || (this.peek().type === 'punct' && this.peek().value === ';')) {
          stmts.push({ kind: 'return', value: null });
        } else {
          stmts.push({ kind: 'return', value: this.parseConditional() });
        }
      } else {
        const assignPath = this.tryParseSafeAssignTarget();
        if (assignPath) {
          this.expect('op', '=');
          const value = this.parseConditional();
          stmts.push({ kind: 'assign', path: assignPath, value });
        } else {
          const expr = this.parseConditional();
          stmts.push({ kind: 'expr', value: expr });
        }
      }
      if (this.peek().type !== 'eof') {
        this.expect('punct', ';');
      }
    }
    return stmts;
  }

  private tryParseSafeAssignTarget(): string[] | null {
    const saved = this.pos;
    if (this.peek().type !== 'ident') {
      return null;
    }
    const root = this.consume().value;
    if (!this.allowedArgs.has(root) || BLOCKED_EXPR_PROPERTIES.has(root)) {
      this.pos = saved;
      return null;
    }
    const path: string[] = [root];
    while (this.match('punct', '.')) {
      if (this.peek().type !== 'ident') {
        this.pos = saved;
        return null;
      }
      const seg = this.consume().value;
      if (BLOCKED_EXPR_PROPERTIES.has(seg)) {
        throw new Error(`Blocked property access: ${seg}`);
      }
      path.push(seg);
    }
    if (path.length >= 2 && this.peek().type === 'op' && this.peek().value === '=') {
      return path;
    }
    this.pos = saved;
    return null;
  }

  private parseConditional(): SafeExprNode {
    this.enterDepth();
    try {
      const test = this.parseLogicalOr();
      if (this.match('punct', '?')) {
        const consequent = this.parseConditional();
        this.expect('punct', ':');
        const alternate = this.parseConditional();
        return { kind: 'conditional', test, consequent, alternate };
      }
      return test;
    } finally {
      this.leaveDepth();
    }
  }

  private parseLogicalOr(): SafeExprNode {
    let left = this.parseLogicalAnd();
    while (this.peek().type === 'op' && (this.peek().value === '||' || this.peek().value === '??')) {
      const op = this.consume().value as '||' | '??';
      const right = this.parseLogicalAnd();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  private parseLogicalAnd(): SafeExprNode {
    let left = this.parseEquality();
    while (this.peek().type === 'op' && this.peek().value === '&&') {
      this.consume();
      const right = this.parseEquality();
      left = { kind: 'binary', op: '&&', left, right };
    }
    return left;
  }

  private parseEquality(): SafeExprNode {
    let left = this.parseRelational();
    while (
      this.peek().type === 'op'
      && (this.peek().value === '===' || this.peek().value === '!==' || this.peek().value === '==' || this.peek().value === '!=')
    ) {
      const op = this.consume().value as '===' | '!==' | '==' | '!=';
      const right = this.parseRelational();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  private parseRelational(): SafeExprNode {
    let left = this.parseAdditive();
    while (
      this.peek().type === 'op'
      && (this.peek().value === '<' || this.peek().value === '<=' || this.peek().value === '>' || this.peek().value === '>=')
    ) {
      const op = this.consume().value as '<' | '<=' | '>' | '>=';
      const right = this.parseAdditive();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  private parseAdditive(): SafeExprNode {
    let left = this.parseMultiplicative();
    while (this.peek().type === 'op' && (this.peek().value === '+' || this.peek().value === '-')) {
      const op = this.consume().value as '+' | '-';
      const right = this.parseMultiplicative();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  private parseMultiplicative(): SafeExprNode {
    let left = this.parseUnary();
    while (this.peek().type === 'op' && (this.peek().value === '*' || this.peek().value === '/' || this.peek().value === '%')) {
      const op = this.consume().value as '*' | '/' | '%';
      const right = this.parseUnary();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  private parseUnary(): SafeExprNode {
    const tok = this.peek();
    if (tok.type === 'op' && (tok.value === '!' || tok.value === '+' || tok.value === '-')) {
      this.consume();
      return { kind: 'unary', op: tok.value, arg: this.parseUnary() };
    }
    if (tok.type === 'ident' && tok.value === 'typeof') {
      this.consume();
      return { kind: 'unary', op: 'typeof', arg: this.parseUnary() };
    }
    return this.parsePostfix();
  }

  private parsePostfix(): SafeExprNode {
    let node = this.parsePrimary();
    while (true) {
      if (this.match('punct', '.')) {
        const prop = this.expect('ident').value;
        if (BLOCKED_EXPR_PROPERTIES.has(prop)) {
          throw new Error(`Blocked property access: ${prop}`);
        }
        node = { kind: 'member', object: node, property: prop, computed: false, optional: false };
        continue;
      }
      if (this.match('op', '?.')) {
        if (this.match('punct', '[')) {
          const propExpr = this.parseConditional();
          this.expect('punct', ']');
          node = { kind: 'member', object: node, property: propExpr, computed: true, optional: true };
        } else if (this.match('punct', '(')) {
          const args = this.parseCallArgs();
          node = { kind: 'call', callee: node, args, optional: true };
        } else {
          const prop = this.expect('ident').value;
          if (BLOCKED_EXPR_PROPERTIES.has(prop)) {
            throw new Error(`Blocked property access: ${prop}`);
          }
          node = { kind: 'member', object: node, property: prop, computed: false, optional: true };
        }
        continue;
      }
      if (this.match('punct', '[')) {
        const propExpr = this.parseConditional();
        this.expect('punct', ']');
        node = { kind: 'member', object: node, property: propExpr, computed: true, optional: false };
        continue;
      }
      if (this.match('punct', '(')) {
        const args = this.parseCallArgs();
        node = { kind: 'call', callee: node, args, optional: false };
        continue;
      }
      break;
    }
    return node;
  }

  private parseCallArgs(): SafeExprNode[] {
    const args: SafeExprNode[] = [];
    if (!this.match('punct', ')')) {
      do {
        args.push(this.parseConditional());
      } while (this.match('punct', ','));
      this.expect('punct', ')');
    }
    return args;
  }

  private parsePrimary(): SafeExprNode {
    const tok = this.peek();
    if (tok.type === 'number') {
      this.consume();
      return { kind: 'literal', value: Number(tok.value) };
    }
    if (tok.type === 'string') {
      this.consume();
      return { kind: 'literal', value: tok.value };
    }
    if (tok.type === 'ident') {
      this.consume();
      if (tok.value === 'true') {
        return { kind: 'literal', value: true };
      }
      if (tok.value === 'false') {
        return { kind: 'literal', value: false };
      }
      if (tok.value === 'null') {
        return { kind: 'literal', value: null };
      }
      if (tok.value === 'undefined') {
        return { kind: 'literal', value: undefined };
      }
      if (tok.value === 'this') {
        return { kind: 'this' };
      }
      if (BLOCKED_EXPR_IDENTIFIERS.has(tok.value) || RESERVED_EXPR_KEYWORDS.has(tok.value)) {
        throw new Error(`Disallowed identifier: ${tok.value}`);
      }
      if (
        !this.allowedArgs.has(tok.value)
        && tok.value !== 'Math'
        && tok.value !== 'Array'
        && !SAFE_EXPR_GLOBAL_FUNCTIONS.has(tok.value)
      ) {
        throw new Error(`Unknown identifier: ${tok.value}`);
      }
      return { kind: 'ident', name: tok.value };
    }
    if (this.match('punct', '(')) {
      const inner = this.parseConditional();
      this.expect('punct', ')');
      return inner;
    }
    if (this.match('punct', '[')) {
      const items: SafeExprNode[] = [];
      if (!this.match('punct', ']')) {
        do {
          if (this.peek().type === 'punct' && this.peek().value === ']') {
            break;
          }
          items.push(this.parseConditional());
        } while (this.match('punct', ','));
        this.expect('punct', ']');
      }
      return { kind: 'array', items };
    }
    throw new Error(`Unexpected token "${tok.value || tok.type}"`);
  }
}

/**
 * Evaluates a validated AST node within a sandboxed scope with strict step and property guards.
 * @zh 在受限作用域内对已校验的 AST 节点求值，强制执行步数与属性访问保护。
 * @param node - node parameter (`SafeExprNode`) / AST 节点参数（`SafeExprNode`）
 * @param rt - rt parameter (`SafeEvalRuntime`) / 求值运行时上下文参数（`SafeEvalRuntime`）
 * @returns Result of type `unknown` / 类型为 `unknown` 的返回值
 */
function evalSafeAst(node: SafeExprNode, rt: SafeEvalRuntime): unknown {
  rt.steps++;
  if (rt.steps > MAX_SAFE_EXPR_STEPS) {
    throw new Error('Expression evaluation step limit exceeded');
  }

  switch (node.kind) {
    case 'literal':
      return node.value;
    case 'this':
      return rt.thisArg;
    case 'ident':
      if (rt.scope.has(node.name)) {
        return rt.scope.get(node.name);
      }
      if (node.name === 'Math') {
        return SAFE_MATH_NS;
      }
      if (node.name === 'Array') {
        return SAFE_ARRAY_NS;
      }
      if (SAFE_EXPR_GLOBAL_FUNCTIONS.has(node.name)) {
        return SAFE_EXPR_GLOBAL_FUNCTIONS.get(node.name);
      }
      return undefined;
    case 'array':
      return node.items.map((item: SafeExprNode) => evalSafeAst(item, rt));
    case 'unary': {
      const val = evalSafeAst(node.arg, rt);
      if (node.op === '!') {
        return !val;
      }
      if (node.op === '+') {
        return +(val as number);
      }
      if (node.op === '-') {
        return -(val as number);
      }
      return typeof val;
    }
    case 'binary': {
      if (node.op === '&&') {
        const left = evalSafeAst(node.left, rt);
        return left ? evalSafeAst(node.right, rt) : left;
      }
      if (node.op === '||') {
        const left = evalSafeAst(node.left, rt);
        return left ? left : evalSafeAst(node.right, rt);
      }
      if (node.op === '??') {
        const left = evalSafeAst(node.left, rt);
        return left !== null && left !== undefined ? left : evalSafeAst(node.right, rt);
      }
      const l = evalSafeAst(node.left, rt);
      const r = evalSafeAst(node.right, rt);
      switch (node.op) {
        case '===': return l === r;
        case '!==': return l !== r;
        case '==': return l == r;
        case '!=': return l != r;
        case '<': return (l as number) < (r as number);
        case '<=': return (l as number) <= (r as number);
        case '>': return (l as number) > (r as number);
        case '>=': return (l as number) >= (r as number);
        case '+': return typeof l === 'string' || typeof r === 'string'
          ? String(l) + String(r)
          : Number(l) + Number(r);
        case '-': return Number(l) - Number(r);
        case '*': return Number(l) * Number(r);
        case '/': return Number(l) / Number(r);
        case '%': return Number(l) % Number(r);
      }
      return undefined;
    }
    case 'conditional':
      return evalSafeAst(node.test, rt)
        ? evalSafeAst(node.consequent, rt)
        : evalSafeAst(node.alternate, rt);
    case 'member': {
      const obj = evalSafeAst(node.object, rt);
      if (rt.shorted === node.object) {
        rt.shorted = node;
        return undefined;
      }
      if (obj === null || obj === undefined) {
        if (node.optional) {
          rt.shorted = node;
          return undefined;
        }
        throw new TypeError('Cannot read property of null or undefined');
      }
      const key = node.computed
        ? String(evalSafeAst(node.property as SafeExprNode, rt))
        : (node.property as string);
      if (BLOCKED_EXPR_PROPERTIES.has(key)) {
        throw new Error(`Blocked property access: ${key}`);
      }
      if (obj === SAFE_MATH_NS) {
        if (SAFE_EXPR_MATH_CONSTANTS.has(key)) {
          return SAFE_EXPR_MATH_CONSTANTS.get(key);
        }
        throw new Error(`Disallowed Math property: ${key}`);
      }
      if (obj === SAFE_ARRAY_NS) {
        throw new Error(`Disallowed Array property: ${key}`);
      }
      return (obj as Record<string, unknown>)[key];
    }
    case 'call': {
      if (node.callee.kind === 'ident') {
        const evaluatedArgs = node.args.map((a: SafeExprNode) => evalSafeAst(a, rt));
        const fn = SAFE_EXPR_GLOBAL_FUNCTIONS.get(node.callee.name);
        if (!fn || rt.scope.has(node.callee.name)) {
          throw new Error(`Disallowed function call: ${node.callee.name}`);
        }
        return fn(...evaluatedArgs);
      }
      if (node.callee.kind === 'member') {
        const receiver = evalSafeAst(node.callee.object, rt);
        if (rt.shorted === node.callee.object) {
          rt.shorted = node;
          return undefined;
        }
        if (receiver === null || receiver === undefined) {
          if (node.callee.optional || node.optional) {
            rt.shorted = node;
            return undefined;
          }
          throw new TypeError('Cannot invoke method on null or undefined');
        }
        const evaluatedArgs = node.args.map((a: SafeExprNode) => evalSafeAst(a, rt));
        const methodName = node.callee.computed
          ? String(evalSafeAst(node.callee.property as SafeExprNode, rt))
          : (node.callee.property as string);
        if (BLOCKED_EXPR_PROPERTIES.has(methodName)) {
          throw new Error(`Blocked method call: ${methodName}`);
        }
        if (receiver === SAFE_MATH_NS) {
          const mathFn = SAFE_EXPR_MATH_METHODS.get(methodName);
          if (!mathFn) {
            throw new Error(`Disallowed Math method: ${methodName}`);
          }
          return mathFn(...evaluatedArgs.map((v: unknown) => Number(v)));
        }
        if (receiver === SAFE_ARRAY_NS) {
          if (methodName === 'isArray') {
            return Array.isArray(evaluatedArgs[0]);
          }
          throw new Error(`Disallowed Array method: ${methodName}`);
        }
        if (typeof receiver === 'string') {
          const strFn = SAFE_EXPR_STRING_DISPATCH.get(methodName);
          if (strFn) {
            return strFn(receiver, evaluatedArgs);
          }
        }
        if (Array.isArray(receiver)) {
          const arrFn = SAFE_EXPR_ARRAY_DISPATCH.get(methodName);
          if (arrFn) {
            return arrFn(receiver, evaluatedArgs);
          }
        }
        if (typeof receiver === 'number') {
          const numFn = SAFE_EXPR_NUMBER_DISPATCH.get(methodName);
          if (numFn) {
            return numFn(receiver, evaluatedArgs);
          }
        }
        throw new Error(`Disallowed method call: ${methodName}`);
      }
      throw new Error('Arbitrary function invocation is not allowed');
    }
  }
}

/**
 * Validates expression parameter names and returns a set of allowed names.
 * @zh 校验表达式参数名列表并返回允许的标识符集合。
 * @param argNames - arg names parameter (`string[]`) / 参数名称列表参数（`string[]`）
 * @returns Result of type `Set<string>` / 类型为 `Set<string>` 的返回值
 */
function buildAllowedArgSet(argNames: string[]): Set<string> {
  if (!Array.isArray(argNames)) {
    throw new Error('argNames must be an array');
  }
  const set = new Set<string>();
  for (const name of argNames) {
    if (
      typeof name !== 'string'
      || !SAFE_IDENT_RE.test(name)
      || BLOCKED_EXPR_IDENTIFIERS.has(name)
      || RESERVED_EXPR_KEYWORDS.has(name)
    ) {
      throw new Error(`Invalid parameter name: ${String(name)}`);
    }
    set.add(name);
  }
  return set;
}

/**
 * Safely writes a value along a validated multi-segment dotted path rooted at a scoped object.
 * @zh 按已校验的多段点分路径安全写入目标对象属性。
 * @param rootObj - root obj parameter (`unknown`) / 根对象参数（`unknown`）
 * @param segments - segments parameter (`string[]`) / 属性路径段参数（`string[]`）
 * @param value - value parameter (`unknown`) / 写入值参数（`unknown`）
 */
function assignSafeDottedPath(rootObj: unknown, segments: string[], value: unknown): void {
  let current: unknown = rootObj;
  for (let i = 1; i < segments.length - 1; i++) {
    const seg = segments[i];
    if (BLOCKED_EXPR_PROPERTIES.has(seg) || current === null || current === undefined || typeof current !== 'object') {
      return;
    }
    current = (current as Record<string, unknown>)[seg];
  }
  const leaf = segments[segments.length - 1];
  if (BLOCKED_EXPR_PROPERTIES.has(leaf) || current === null || current === undefined || typeof current !== 'object') {
    return;
  }
  (current as Record<string, unknown>)[leaf] = value;
}

// @dynamic
/**
 * Class `DuiBase` encapsulating dui base data structures and logic in `src/base`.
 * @zh 类 `DuiBase`，封装 `src/base` 中的DUI基础数据结构与处理逻辑。
 */
export class DuiBase {

  /**
   * Property `componentFactoryMap` (`Map<string, DuiComponentDescriptor<unknown>>`) storing component factory map.
   * @zh 属性 `componentFactoryMap`（类型：`Map<string, DuiComponentDescriptor<unknown>>`），用于存储或配置组件元数据映射表。
   */
  private static componentFactoryMap: Map<string, DuiComponentDescriptor<unknown>> = new Map<string, DuiComponentDescriptor<unknown>>();

  /**
   * Executes `registerComponentFactory` to register dynamic component metadata.
   * @zh 执行 `registerComponentFactory`，用于注册动态组件元数据（兼容旧版双参数调用与新版单参数调用）。
   * @param arg0 - components or legacy resolver (`Type<unknown>[] | unknown`) / 组件列表或历史兼容占位的解析器（`Type<unknown>[] | unknown`）
   * @param arg1 - components parameter (`Type<unknown>[]`) / 组件列表参数（`Type<unknown>[]`）
   */
  static registerComponentFactory(components: Type<unknown>[]): void;
  static registerComponentFactory(legacyResolver: unknown, components: Type<unknown>[]): void;
  static registerComponentFactory(
    arg0: Type<unknown>[] | unknown,
    arg1?: Type<unknown>[],
  ): void {
    const components: Type<unknown>[] | undefined = Array.isArray(arg0)
      ? (arg0 as Type<unknown>[])
      : arg1;
    if (Array.isArray(components) && components.length > 0) {
      components.forEach((compType: Type<unknown>) => {
        const mirror = reflectComponentType(compType);
        if (mirror) {
          const descriptor: DuiComponentDescriptor<unknown> = {
            selector: mirror.selector,
            componentType: compType,
            inputs: mirror.inputs,
            outputs: mirror.outputs,
          };
          DuiBase.componentFactoryMap.set(mirror.selector, descriptor);
          if (mirror.selector.includes(',')) {
            mirror.selector.split(',').forEach((part: string) => {
              const trimmed = part.trim();
              if (trimmed && !DuiBase.componentFactoryMap.has(trimmed)) {
                DuiBase.componentFactoryMap.set(trimmed, descriptor);
              }
            });
          }
        }
      });
    }
  }

  /**
   * Executes `hasComponentFactory` to handle has component factory.
   * @zh 执行 `hasComponentFactory`，用于是否包含组件工厂。
   * @param type - type parameter (`string`) / 类型参数（`string`）
   * @returns Result of type `boolean` / 类型为 `boolean` 的返回值
   */
  static hasComponentFactory(type: string): boolean {
    return DuiBase.componentFactoryMap.has(type);
  }

  /**
   * Executes `getComponentFactory` to handle get component factory.
   * @zh 执行 `getComponentFactory`，用于获取已注册组件描述元数据。
   * @param selector - selector parameter (`string`) / 选择器参数（`string`）
   * @returns Result of type `DuiComponentDescriptor<unknown>` / 类型为 `DuiComponentDescriptor<unknown>` 的返回值
   */
  static getComponentFactory(selector: string): DuiComponentDescriptor<unknown> | undefined {
    return DuiBase.componentFactoryMap.get(selector);
  }

  /**
   * Executes `getComponentType` to retrieve a registered component class by selector.
   * @zh 执行 `getComponentType`，根据选择器获取已注册的组件类型。
   * @param selector - selector parameter (`string`) / 选择器参数（`string`）
   * @returns Result of type `Type<unknown>` / 类型为 `Type<unknown>` 的返回值
   */
  static getComponentType(selector: string): Type<unknown> | undefined {
    return DuiBase.componentFactoryMap.get(selector)?.componentType;
  }


  /**
   * Executes `emptyFn` to handle empty fn.
   * @zh 执行 `emptyFn`，用于空函数。
   */
  public static emptyFn() { }

  /**
   * Executes `toggleInArray` to handle toggle in array.
   * @zh 执行 `toggleInArray`，用于开关在数组。
   * @param item - item parameter (`T`) / 条目参数（`T`）
   * @param array - array parameter (`T[]`) / 数组参数（`T[]`）
   */
  public static toggleInArray<T>(item: T, array: T[]): void {
    if (array.indexOf(item) === -1) {
      array.push(item);
    } else {
      array.splice(array.indexOf(item), 1);
    }
  }

  /**
   * Executes `handleize` to handle handleize.
   * @zh 执行 `handleize`，用于handleize。
   * @param text - text parameter (`string | number`) / 文本参数（`string | number`）
   * @returns Result of type `string` / 类型为 `string` 的返回值
   */
  public static handleize(text: string | number): string {
    return text.toString().toLowerCase()
      .replace(/\s+/g, '-')           // Replace spaces with -
      .replace(/[^\w\-]+/g, '')       // Remove all non-word chars
      .replace(/\-\-+/g, '-')         // Replace multiple - with single -
      .replace(/^-+/, '')             // Trim - from start of text
      .replace(/-+$/, '');            // Trim - from end of text
  }

  /**
   * Executes `isUnsafeKey` to handle is unsafe key.
   * @zh 执行 `isUnsafeKey`，用于是否为Unsafe键。
   * @param key - key parameter (`string`) / 键参数（`string`）
   * @returns Result of type `boolean` / 类型为 `boolean` 的返回值
   */
  private static isUnsafeKey(key: string): boolean {
    return key === '__proto__' || key === 'constructor' || key === 'prototype';
  }

  /**
   * Executes `apply` to handle apply.
   * @zh 执行 `apply`，用于应用。
   * @param o - o parameter (`T`) / o参数（`T`）
   * @param c - c parameter (`C`) / c参数（`C`）
   * @param defaults - defaults parameter (`object`) / 默认值集合参数（`object`）
   */
  public static apply<T extends object, C extends object>(o: T, c: C, defaults?: object): T & C {
    if (defaults) {
      DuiBase.apply(o, defaults);
    }
    if (o && c && typeof c === 'object') {
      for (const p in c) {
        if (DuiBase.isUnsafeKey(p)) {
          continue;
        }
        try {
          (o as Record<string, unknown>)[p] = c[p];
        } catch (error) {
          console.error(error + ':' + p);
        }
      }
    }
    return o as T & C;
  }

  /**
   * Executes `applyIf` to handle apply if.
   * @zh 执行 `applyIf`，用于应用If。
   * @param o - o parameter (`T`) / o参数（`T`）
   * @param c - c parameter (`C`) / c参数（`C`）
   */
  public static applyIf<T extends object, C extends object>(o: T, c: C): T & C {
    if (o) {
      for (const p in c) {
        if (DuiBase.isUnsafeKey(p)) {
          continue;
        }
        if (isUndefined((o as Record<string, unknown>)[p])) {
          (o as Record<string, unknown>)[p] = c[p];
        }
      }
    }
    return o as T & C;
  }

  /**
   * Executes `override` to handle override.
   * @zh 执行 `override`，用于override。
   * @param origclass - origclass parameter (`Function`) / origclass参数（`Function`）
   * @param overrides - overrides parameter (`object`) / overrides参数（`object`）
   */
  public static override(origclass: Function, overrides: object): void {
    if (overrides) {
      const p: Record<string, unknown> = origclass.prototype;
      DuiBase.apply(p, overrides);
      if (overrides.hasOwnProperty('toString')) {
        p.toString = overrides.toString;
      }
    }
  }
  /**
   * Executes `getFieldByType` to handle get field by type.
   * @zh 执行 `getFieldByType`，用于获取字段按类型。
   * @param type - type parameter (`string`) / 类型参数（`string`）
   */
  public static getFieldByType(type: string): Type<unknown> {
    const factory = DuiBase.getComponentFactory(type);
    if (factory) {
      return factory.componentType;
    } else {
      throw new Error(type + ' not exits in factory');
    }
  }

  /**
   * Executes `getCmp` to handle get cmp.
   * @zh 执行 `getCmp`，用于获取Cmp。
   * @param id - id parameter (`string`) / 唯一标识参数（`string`）
   */
  public static getCmp(id: string): Type<unknown> {
    const factory = DuiBase.getComponentFactory(id);
    if (factory) {
      return factory.componentType;
    } else {
      throw new Error(id + ' not exits in factory');
    }
  }

  /**
   * Executes `getKey` to handle get key.
   * @zh 执行 `getKey`，用于获取键。
   * @param controlKey - control key parameter (`string`) / 表单控件键参数（`string`）
   * @param actualKey - actual key parameter (`string`) / actual键参数（`string`）
   */
  public static getKey(controlKey: string, actualKey: string): string {
    return actualKey ? actualKey + '.' + controlKey : controlKey;
  }

  /**
   * Executes `reverseDeepMerge` to handle reverse deep merge.
   * @zh 执行 `reverseDeepMerge`，用于反向Deep合并。
   * @param dest - dest parameter (`any`) / 目标路径参数（`any`）
   * @param args - args parameter (`object[]`) / 参数列表参数（`object[]`）
   */
  public static reverseDeepMerge<T extends object>(target: T, ...args: object[]): T {
    const dest = target as Record<string, unknown>;
    args.forEach((source) => {
      const src = source as Record<string, unknown>;
      for (const srcArg in src) {
        if (DuiBase.isUnsafeKey(srcArg)) {
          continue;
        }
        if (isNullOrUndefined(dest[srcArg]) || isBlankString(dest[srcArg])) {
          if (isFunction(src[srcArg])) {
            dest[srcArg] = src[srcArg];
          } else {
            dest[srcArg] = clone(src[srcArg]);
          }
        } else if (DuiBase.objAndSameType(dest[srcArg], src[srcArg])) {
          DuiBase.reverseDeepMerge(dest[srcArg] as object, src[srcArg] as object);
        }
      }
    });
    return target;
  }
  /**
   * Executes `defineHiddenProp` to handle define hidden prop.
   * @zh 执行 `defineHiddenProp`，用于定义隐藏属性。
   * @param field - field parameter (`object`) / 字段参数（`object`）
   * @param prop - prop parameter (`string`) / 属性参数（`string`）
   * @param defaultValue - default value parameter (`unknown`) / 默认值参数（`unknown`）
   */
  public static defineHiddenProp(field: object, prop: string, defaultValue: unknown): void {
    Object.defineProperty(field, prop, { enumerable: false, writable: true, configurable: true });
    (field as Record<string, unknown>)[prop] = defaultValue;
  }
  /**
   * Executes `objAndSameType` to handle obj and same type.
   * @zh 执行 `objAndSameType`，用于对象And相同类型。
   * @param obj1 - obj1 parameter (`unknown`) / obj1参数（`unknown`）
   * @param obj2 - obj2 parameter (`unknown`) / obj2参数（`unknown`）
   */
  public static objAndSameType(obj1: unknown, obj2: unknown): boolean {
    return isObjectLike(obj1) && isObjectLike(obj2)
      && Object.getPrototypeOf(obj1) === Object.getPrototypeOf(obj2)
      && !(Array.isArray(obj1) || Array.isArray(obj2));
  }
  /**
   * Executes `stringIsInteger` to handle string is integer.
   * @zh 执行 `stringIsInteger`，用于字符串是否为Integer。
   * @param str - str parameter (`string`) / 字符串参数（`string`）
   */
  public static stringIsInteger(str: string): boolean {
    return (!isUndefined(str) && !isNull(str)) && /^\d+$/.test(str);
  }

  /**
   * Executes `evalFunctionExpression` to handle eval function expression.
   * @zh 执行 `evalFunctionExpression`，用于以受限 AST 求值器安全求值函数表达式（无 Function/eval）。
   * @param expression - expression parameter (`string`) / 表达式参数（`string`）
   * @param argNames - arg names parameter (`string[]`) / 参数名称列表参数（`string[]`）
   * @returns Result of type `Function` / 类型为 `Function` 的返回值
   */
  public static evalFunctionExpression(expression: string, argNames: string[]): Function | undefined {
    try {
      if (typeof expression !== 'string') {
        return undefined;
      }
      const allowedArgs = buildAllowedArgSet(argNames);
      const tokens = tokenizeSafeExpr(expression);
      const parser = new SafeExprParser(tokens, allowedArgs);
      const statements = parser.parseStatements();
      const paramList = argNames.slice();
      return function (this: unknown, ...args: unknown[]): unknown {
        const scope = new Map<string, unknown>();
        for (let i = 0; i < paramList.length; i++) {
          scope.set(paramList[i], args[i]);
        }
        const rt: SafeEvalRuntime = { scope, thisArg: this, steps: 0, shorted: null };
        for (const stmt of statements) {
          if (stmt.kind === 'return') {
            return stmt.value ? evalSafeAst(stmt.value, rt) : undefined;
          }
          if (stmt.kind === 'assign') {
            const val = evalSafeAst(stmt.value, rt);
            assignSafeDottedPath(scope.get(stmt.path[0]), stmt.path, val);
          } else {
            evalSafeAst(stmt.value, rt);
          }
        }
        return undefined;
      };
    } catch (error) {
      console.error(error);
      return undefined;
    }
  }

  /**
   * Executes `evalStringExpression` to handle eval string expression.
   * @zh 执行 `evalStringExpression`，用于以受限 AST 求值器安全求值字符串表达式（无 Function/eval）。
   * @param expression - expression parameter (`string`) / 表达式参数（`string`）
   * @param argNames - arg names parameter (`string[]`) / 参数名称列表参数（`string[]`）
   * @returns Result of type `Function` / 类型为 `Function` 的返回值
   */
  public static evalStringExpression(expression: string, argNames: string[]): Function | undefined {
    try {
      if (typeof expression !== 'string') {
        return undefined;
      }
      const allowedArgs = buildAllowedArgSet(argNames);
      const tokens = tokenizeSafeExpr(expression);
      const parser = new SafeExprParser(tokens, allowedArgs);
      const ast = parser.parseSingleExpression();
      const paramList = argNames.slice();
      return function (this: unknown, ...args: unknown[]): unknown {
        const scope = new Map<string, unknown>();
        for (let i = 0; i < paramList.length; i++) {
          scope.set(paramList[i], args[i]);
        }
        const rt: SafeEvalRuntime = { scope, thisArg: this, steps: 0, shorted: null };
        return evalSafeAst(ast, rt);
      };
    } catch (error) {
      console.error(error);
      return undefined;
    }
  }

  /**
   * Executes `evalExpressionValueSetter` to handle eval expression value setter.
   * @zh 执行 `evalExpressionValueSetter`，用于构建纯点分路径安全写入函数（无 Function/eval）。
   * @param expression - expression parameter (`string`) / 表达式参数（`string`）
   * @param argNames - arg names parameter (`string[]`) / 参数名称列表参数（`string[]`）
   * @returns Result of type `(...args: unknown[]) => void` / 类型为 `(...args: unknown[]) => void` 的返回值
   */
  public static evalExpressionValueSetter(expression: string, argNames: string[]): (...args: unknown[]) => void {
    const noop = (): void => {};
    if (typeof expression !== 'string' || !Array.isArray(argNames)) {
      return noop;
    }
    const trimmed = expression.trim();
    if (!SAFE_DOTTED_PATH_RE.test(trimmed)) {
      return noop;
    }
    const segments = trimmed.split('.');
    for (const seg of segments) {
      if (BLOCKED_EXPR_PROPERTIES.has(seg)) {
        return noop;
      }
    }
    const valueIdx = argNames.indexOf('expressionValue');
    const rootIdx = argNames.indexOf(segments[0]);
    if (valueIdx < 0 || rootIdx < 0 || rootIdx === valueIdx) {
      return noop;
    }
    return (...args: unknown[]): void => {
      assignSafeDottedPath(args[rootIdx], segments, args[valueIdx]);
    };
  }
  /**
   * Executes `evalExpression` to handle eval expression.
   * @zh 执行 `evalExpression`，用于求值表达式。
   * @param expression - expression parameter (`string | boolean | Function`) / 表达式参数（`string | boolean | Function`）
   * @param thisArg - this arg parameter (`unknown`) / this参数参数（`unknown`）
   * @param argVal - arg val parameter (`unknown[]`) / 参数值参数（`unknown[]`）
   * @returns Result of type `unknown` / 类型为 `unknown` 的返回值
   */
  public static evalExpression(expression: string | Function | boolean, thisArg: unknown, argVal: unknown[]): unknown {
    if (expression instanceof Function) {
      return expression.apply(thisArg, argVal);
    } else {
      return expression ? true : false;
    }
  }

  /**
   * Executes `copyTo` to handle copy to.
   * @zh 执行 `copyTo`，用于复制转换为。
   * @param dest - dest parameter (`T`) / 目标路径参数（`T`）
   * @param source - source parameter (`object`) / 源参数（`object`）
   * @param names - names parameter (`string | string[]`) / 名称列表参数（`string | string[]`）
   */
  public static copyTo<T extends object>(dest: T, source: object, names: string | string[]): T {
    const list = typeof names == 'string' ? names.split(/[,;\s]/) : names;
    each(list, (name: string) => {
      if (source.hasOwnProperty(name)) {
        (dest as Record<string, unknown>)[name] = (source as Record<string, unknown>)[name];
      }
    });
    return dest;
  }
  /**
   * Executes `isEmpty` to handle is empty.
   * @zh 执行 `isEmpty`，用于是否为空。
   * @param v - v parameter (`unknown`) / v参数（`unknown`）
   * @param allowBlank - allow blank parameter (`boolean`) / 允许Blank参数（`boolean`）
   * @returns Result of type `boolean` / 类型为 `boolean` 的返回值
   */
  public static isEmpty(v: unknown, allowBlank?: boolean): boolean {
    if (v === null || v === undefined) {
      return true;
    }
    if (typeof v === 'string') {
      return !allowBlank ? v === '' : false;
    }
    if (Array.isArray(v)) {
      return v.length === 0;
    }
    if (v instanceof RegExp || v instanceof Date) {
      return false;
    }
    if (v instanceof Map || v instanceof Set) {
      return v.size === 0;
    }
    if (isObjectLike(v)) {
      const proto: unknown = Object.getPrototypeOf(v);
      if (proto === Object.prototype || proto === null) {
        return Object.keys(v as object).length === 0;
      }
      return false;
    }
    return false;
  }

  /**
   * Executes `escapeRe` to handle escape re.
   * @zh 执行 `escapeRe`，用于escapeRe。
   * @param s - s parameter (`string`) / s参数（`string`）
   */
  public static escapeRe(s: string): string {
    return s.replace(/([-.*+?^${}()|[\]\/\\])/g, '\\$1');
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  /**
   * Executes `destroy` to handle destroy.
   * @zh 执行 `destroy`，用于销毁。
   * @param args - args parameter (`unknown[]`) / 参数列表参数（`unknown[]`）
   */
  static destroy(...args: unknown[]): void {
    each(args, (arg: unknown) => {
      if (!arg) {
        return;
      }
      if (Array.isArray(arg)) {
        this.destroy(...arg);
        return;
      }
      const target = arg as { destroy?: () => void; dom?: unknown; remove?: () => void };
      if (typeof target.destroy === 'function') {
        target.destroy();
      } else if (target.dom) {
        target.remove?.();
      }
    });
  }
  public static intercept(o: object, name: string, fn: Function, scope?: object): void {
    const target = o as Record<string, { createInterceptor: (fn: Function, scope?: object) => unknown }>;
    target[name] = target[name].createInterceptor(fn, scope) as typeof target[string];
  }


  /**
   * Executes `callback` to handle callback.
   * @zh 执行 `callback`，用于回调函数。
   * @param cb - cb parameter (`unknown`) / cb参数（`unknown`）
   * @param scope - scope parameter (`object`) / scope参数（`object`）
   * @param args - args parameter (`unknown[]`) / 参数列表参数（`unknown[]`）
   * @param delay - delay parameter (`number`) / 延迟参数（`number`）
   */
  public static callback(cb: unknown, scope: object, args?: unknown[], delay?: number): void {
    if (typeof cb === 'function') {
      if (delay) {
        (cb as Function & { defer: (delay: number, scope: object, args: unknown[]) => void }).defer(delay, scope, args || []);
      } else {
        cb.apply(scope, args || []);
      }
    }
  }


  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  /**
   * Executes `format` to handle format.
   * @zh 执行 `format`，用于格式化。
   * @param var_args - var args parameter (`unknown[]`) / var参数列表参数（`unknown[]`）
   */
  public static format(...var_args: unknown[]): string {
    const format = String(var_args[0]);
    const args = var_args.slice(1);
    return format.replace(/\{(\d+)\}/g, function (m: string, i: string) {
      return String(args[Number(i)]);
    });
  }

  /**
   * Executes `toArray` to handle to array.
   * @zh 执行 `toArray`，用于转换为数组。
   * @param a - a parameter (`ArrayLike<T>`) / a参数（`ArrayLike<T>`）
   * @param i - i parameter (`number`) / i参数（`number`）
   * @param j - j parameter (`number`) / j参数（`number`）
   */
  public static toArray<T>(a: ArrayLike<T>, i?: number, j?: number): T[] {
    return Array.prototype.slice.call(a, i || 0, j || a.length);
  }

  /**
   * Executes `filterArrayByString` to handle filter array by string.
   * @zh 执行 `filterArrayByString`，用于过滤数组按字符串。
   * @param mainArr - main arr parameter (`T[]`) / 主Arr参数（`T[]`）
   * @param searchText - search text parameter (`string`) / 搜索文本参数（`string`）
   * @returns Result of type `T[]` / 类型为 `T[]` 的返回值
   */
  public static filterArrayByString<T>(mainArr: T[], searchText: string): T[] {
    if (searchText === '') {
      return mainArr;
    }

    searchText = searchText.toLowerCase();

    return mainArr.filter(itemObj => {
      return this.searchInObj(itemObj, searchText);
    });
  }

  /**
   * Executes `searchInObj` to handle search in obj.
   * @zh 执行 `searchInObj`，用于搜索在对象。
   * @param itemObj - item obj parameter (`unknown`) / 条目对象参数（`unknown`）
   * @param searchText - search text parameter (`string`) / 搜索文本参数（`string`）
   * @returns Result of type `boolean` / 类型为 `boolean` 的返回值
   */
  public static searchInObj(itemObj: unknown, searchText: string): boolean {
    for (const prop in itemObj as object) {
      if (!Object.prototype.hasOwnProperty.call(itemObj, prop)) {
        continue;
      }

      const value: unknown = (itemObj as Record<string, unknown>)[prop];

      if (typeof value === 'string') {
        if (this.searchInString(value, searchText)) {
          return true;
        }
      } else if (Array.isArray(value)) {
        if (this.searchInArray(value, searchText)) {
          return true;
        }
      }

      if (typeof value === 'object') {
        if (this.searchInObj(value, searchText)) {
          return true;
        }
      }
    }
    return false;
  }

  /**
   * Search in array
   *
   *  arr
   *  searchText
   *  {boolean}

   * @zh 执行 `searchInArray`，用于搜索在数组。
   */
  public static searchInArray(arr: unknown[], searchText: string): boolean {
    for (const value of arr) {
      if (typeof value === 'string') {
        if (this.searchInString(value, searchText)) {
          return true;
        }
      }
      if (typeof value === 'object') {
        if (this.searchInObj(value, searchText)) {
          return true;
        }
      }
    }
    return false;
  }

  /**
   * Executes `searchInString` to handle search in string.
   * @zh 执行 `searchInString`，用于搜索在字符串。
   * @param value - value parameter (`string`) / 值参数（`string`）
   * @param searchText - search text parameter (`string`) / 搜索文本参数（`string`）
   * @returns Result of type `boolean` / 类型为 `boolean` 的返回值
   */
  public static searchInString(value: string, searchText: string): boolean {
    return value.toLowerCase().includes(searchText);
  }
}

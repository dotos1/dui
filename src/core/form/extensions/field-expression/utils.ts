/**
 * @fileoverview Module `src/core/form/extensions/field-expression/utils.ts` providing utils definitions and implementation.
 * @zh 模块文件 `src/core/form/extensions/field-expression/utils.ts`，提供工具集相关的定义与实现。
 */

/**
 * Constant `BLOCKED_IDENTIFIERS` (`ReadonlySet<string>`) listing global/host identifiers disallowed in string expressions.
 * @zh 常量 `BLOCKED_IDENTIFIERS`（类型：`ReadonlySet<string>`），定义字符串表达式中禁止访问的全局与宿主标识符集合。
 */
const BLOCKED_IDENTIFIERS: ReadonlySet<string> = new Set<string>([
  'window',
  'document',
  'globalThis',
  'self',
  'top',
  'parent',
  'frames',
  'opener',
  'localStorage',
  'sessionStorage',
  'indexedDB',
  'eval',
  'Function',
  'constructor',
  '__proto__',
  'prototype',
  'fetch',
  'XMLHttpRequest',
  'WebSocket',
  'importScripts',
  'process',
  'require',
  'module',
  'exports',
  'location',
  'navigator',
  'history',
  'alert',
  'confirm',
  'prompt',
]);

/**
 * Constant `BLOCKED_PROPERTIES` (`ReadonlySet<string>`) listing prototype and sensitive host properties disallowed during expression evaluation.
 * @zh 常量 `BLOCKED_PROPERTIES`（类型：`ReadonlySet<string>`），定义表达式求值中禁止读取的原型链与敏感宿主属性集合。
 */
const BLOCKED_PROPERTIES: ReadonlySet<string> = new Set<string>([
  '__proto__',
  'prototype',
  'constructor',
  '__defineGetter__',
  '__defineSetter__',
  '__lookupGetter__',
  '__lookupSetter__',
  'ownerDocument',
  'defaultView',
  'window',
  'document',
  'globalThis',
  'self',
  'top',
  'parent',
  'frames',
  'opener',
  'location',
  'localStorage',
  'sessionStorage',
  'indexedDB',
  'cookie',
  'injector',
  '__ngContext__',
  '_lView',
  '_tView',
  'nativeElement',
  'viewContainerRef',
  'elementRef',
  'http',
  'httpClient',
]);

/**
 * Constant `RESERVED_KEYWORDS` (`ReadonlySet<string>`) listing JavaScript keywords forbidden in declarative expressions.
 * @zh 常量 `RESERVED_KEYWORDS`（类型：`ReadonlySet<string>`），定义声明式表达式中禁止使用的 JavaScript 关键字集合。
 */
const RESERVED_KEYWORDS: ReadonlySet<string> = new Set<string>([
  'var',
  'let',
  'const',
  'function',
  'class',
  'new',
  'return',
  'throw',
  'try',
  'catch',
  'finally',
  'if',
  'else',
  'for',
  'while',
  'do',
  'switch',
  'case',
  'break',
  'continue',
  'delete',
  'void',
  'in',
  'instanceof',
  'with',
  'debugger',
  'import',
  'export',
  'await',
  'async',
  'yield',
  'this',
  'super',
]);

/**
 * Constant `ALLOWED_STRING_METHODS` (`ReadonlySet<string>`) listing safe string methods allowed on string values.
 * @zh 常量 `ALLOWED_STRING_METHODS`（类型：`ReadonlySet<string>`），定义字符串值上允许调用的安全方法白名单。
 */
const ALLOWED_STRING_METHODS: ReadonlySet<string> = new Set<string>([
  'trim',
  'toLowerCase',
  'toUpperCase',
  'startsWith',
  'endsWith',
  'includes',
  'indexOf',
  'slice',
  'substring',
]);

/**
 * Constant `ALLOWED_ARRAY_METHODS` (`ReadonlySet<string>`) listing safe array methods allowed on array values.
 * @zh 常量 `ALLOWED_ARRAY_METHODS`（类型：`ReadonlySet<string>`），定义数组值上允许调用的安全方法白名单。
 */
const ALLOWED_ARRAY_METHODS: ReadonlySet<string> = new Set<string>([
  'includes',
  'indexOf',
  'join',
]);

/**
 * Constant `ALLOWED_NUMBER_METHODS` (`ReadonlySet<string>`) listing safe number methods allowed on numeric values.
 * @zh 常量 `ALLOWED_NUMBER_METHODS`（类型：`ReadonlySet<string>`），定义数值上允许调用的安全方法白名单。
 */
const ALLOWED_NUMBER_METHODS: ReadonlySet<string> = new Set<string>(['toFixed']);

/**
 * Type alias `SafePrimitive` representing primitive values safe for pure helper calls.
 * @zh 类型别名 `SafePrimitive`，表示可用于纯函数调用的安全原始值类型。
 */
type SafePrimitive = string | number | boolean | null | undefined;

/**
 * Constant `ALLOWED_GLOBAL_FUNCTIONS` (`ReadonlyMap<string, (...args: SafePrimitive[]) => unknown>`) listing whitelisted pure conversion helpers.
 * @zh 常量 `ALLOWED_GLOBAL_FUNCTIONS`（类型：`ReadonlyMap<string, (...args: SafePrimitive[]) => unknown>`），定义允许直接调用的纯类型转换函数白名单。
 */
const ALLOWED_GLOBAL_FUNCTIONS: ReadonlyMap<string, (...args: SafePrimitive[]) => unknown> = new Map<
  string,
  (...args: SafePrimitive[]) => unknown
>([
  ['Number', (...a: SafePrimitive[]): number => (a.length ? Number(a[0]) : 0)],
  ['String', (...a: SafePrimitive[]): string => (a.length ? String(a[0]) : '')],
  ['Boolean', (v: SafePrimitive): boolean => Boolean(v)],
  ['parseInt', (v: SafePrimitive, radix?: SafePrimitive): number => parseInt(String(v), radix === undefined ? undefined : Number(radix))],
  ['parseFloat', (v: SafePrimitive): number => parseFloat(String(v))],
  ['isNaN', (v: SafePrimitive): boolean => Number.isNaN(Number(v))],
]);

/**
 * Constant `ALLOWED_MATH_FUNCTIONS` (`ReadonlyMap<string, (...args: number[]) => number>`) listing whitelisted `Math` functions.
 * @zh 常量 `ALLOWED_MATH_FUNCTIONS`（类型：`ReadonlyMap<string, (...args: number[]) => number>`），定义允许调用的 `Math` 纯函数白名单。
 */
const ALLOWED_MATH_FUNCTIONS: ReadonlyMap<string, (...args: number[]) => number> = new Map<
  string,
  (...args: number[]) => number
>([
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
 * Constant `MATH_CONSTANTS` (`ReadonlyMap<string, number>`) listing whitelisted `Math` numeric constants.
 * @zh 常量 `MATH_CONSTANTS`（类型：`ReadonlyMap<string, number>`），定义允许访问的 `Math` 常量白名单。
 */
const MATH_CONSTANTS: ReadonlyMap<string, number> = new Map<string, number>([
  ['PI', Math.PI],
  ['E', Math.E],
]);

/**
 * Constant `MAX_EXPRESSION_LENGTH` (`2048`) limiting maximum expression string length (default: `2048`).
 * @zh 常量 `MAX_EXPRESSION_LENGTH`（类型：`2048`），限制表达式字符串最大长度（默认值：`2048`）。
 */
const MAX_EXPRESSION_LENGTH = 2048;

/**
 * Constant `MAX_AST_DEPTH` (`64`) limiting maximum parser recursion depth (default: `64`).
 * @zh 常量 `MAX_AST_DEPTH`（类型：`64`），限制表达式解析最大递归深度（默认值：`64`）。
 */
const MAX_AST_DEPTH = 64;

/**
 * Constant `MAX_EVAL_STEPS` (`500`) limiting maximum AST evaluation steps per call (default: `500`).
 * @zh 常量 `MAX_EVAL_STEPS`（类型：`500`），限制单次表达式求值的最大执行步数（默认值：`500`）。
 */
const MAX_EVAL_STEPS = 500;

/**
 * Constant `MAX_STRING_LENGTH` (`8192`) limiting maximum concatenated string length during evaluation (default: `8192`).
 * @zh 常量 `MAX_STRING_LENGTH`（类型：`8192`），限制求值期间字符串拼接的最大长度（默认值：`8192`）。
 */
const MAX_STRING_LENGTH = 8192;

/**
 * Type alias `TokenType` representing lexer token categories.
 * @zh 类型别名 `TokenType`，表示词法分析器的记号类型。
 */
type TokenType = 'number' | 'string' | 'ident' | 'op' | 'punct' | 'eof';

/**
 * Interface `Token` representing a single lexical token.
 * @zh 接口 `Token`，表示单个词法记号。
 */
interface Token {
  /**
   * Property `type` (`TokenType`) storing token category.
   * @zh 属性 `type`（类型：`TokenType`），用于存储记号类型。
   */
  type: TokenType;
  /**
   * Property `value` (`string`) storing token raw value.
   * @zh 属性 `value`（类型：`string`），用于存储记号值。
   */
  value: string;
}

/**
 * Type alias `BinaryOp` representing allowed binary operators.
 * @zh 类型别名 `BinaryOp`，表示允许的二元运算符。
 */
type BinaryOp =
  | '||'
  | '&&'
  | '??'
  | '=='
  | '!='
  | '==='
  | '!=='
  | '<'
  | '<='
  | '>'
  | '>='
  | '+'
  | '-'
  | '*'
  | '/'
  | '%';

/**
 * Type alias `ExprNode` representing AST nodes of the restricted safe expression grammar.
 * @zh 类型别名 `ExprNode`，表示受限安全表达式语法的抽象语法树节点。
 */
type ExprNode =
  | { kind: 'literal'; value: unknown }
  | { kind: 'ident'; name: string }
  | { kind: 'array'; items: ExprNode[] }
  | { kind: 'unary'; op: '!' | '+' | '-' | 'typeof'; arg: ExprNode }
  | { kind: 'binary'; op: BinaryOp; left: ExprNode; right: ExprNode }
  | { kind: 'conditional'; test: ExprNode; consequent: ExprNode; alternate: ExprNode }
  | { kind: 'member'; object: ExprNode; property: string; optional: boolean }
  | { kind: 'index'; object: ExprNode; index: ExprNode; optional: boolean }
  | { kind: 'methodCall'; object: ExprNode; method: string; args: ExprNode[]; optional: boolean }
  | { kind: 'call'; fn: string; args: ExprNode[] };

/**
 * Interface `EvalState` holding per-evaluation step budget and optional-chaining short-circuit state.
 * @zh 接口 `EvalState`，保存单次求值的步数预算与可选链短路状态。
 */
interface EvalState {
  /**
   * Property `steps` (`number`) storing evaluated AST node count.
   * @zh 属性 `steps`（类型：`number`），用于记录已求值节点步数。
   */
  steps: number;
  /**
   * Property `shorted` (`ExprNode`) storing the most recently short-circuited optional chain node.
   * @zh 属性 `shorted`（类型：`ExprNode`），用于记录最近一次可选链短路的节点。
   */
  shorted: ExprNode | null;
}

/**
 * Executes `isSafePrimitive` to check whether a runtime value is a primitive.
 * @zh 执行 `isSafePrimitive`，判断运行时值是否为安全原始类型。
 * @param value - value parameter (`unknown`) / 待检查值参数（`unknown`）
 * @returns Result of type `boolean` / 类型为 `boolean` 的返回值
 */
function isSafePrimitive(value: unknown): value is SafePrimitive {
  return (
    value === null ||
    value === undefined ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  );
}

/**
 * Executes `tokenizeExpression` to lex a declarative expression string into tokens.
 * @zh 执行 `tokenizeExpression`，将声明式表达式字符串词法切分为记号列表。
 * @param input - input parameter (`string`) / 表达式字符串参数（`string`）
 * @returns Result of type `Token[]` / 类型为 `Token[]` 的返回值
 */
function tokenizeExpression(input: string): Token[] | null {
  if (input.length > MAX_EXPRESSION_LENGTH) {
    return null;
  }
  const tokens: Token[] = [];
  let i = 0;
  const n = input.length;

  const isIdentStart = (ch: string): boolean => /[\p{L}\p{Nl}_$]/u.test(ch);
  const isIdentPart = (ch: string): boolean => /[\p{L}\p{Nl}\p{Mn}\p{Mc}\p{Nd}_$]/u.test(ch);
  const isDigit = (ch: string): boolean => ch >= '0' && ch <= '9';

  while (i < n) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '`') {
      return null;
    }
    if (ch === '\'' || ch === '"') {
      const quote = ch;
      i++;
      let out = '';
      let closed = false;
      while (i < n) {
        const c = input[i];
        if (c === '\\') {
          i++;
          if (i >= n) {
            return null;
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
          } else {
            return null;
          }
          i++;
        } else if (c === quote) {
          closed = true;
          i++;
          break;
        } else {
          out += c;
          i++;
        }
      }
      if (!closed) {
        return null;
      }
      tokens.push({ type: 'string', value: out });
      continue;
    }
    if (isDigit(ch) || (ch === '.' && i + 1 < n && isDigit(input[i + 1]))) {
      const start = i;
      let hasDot = false;
      while (i < n) {
        const c = input[i];
        if (c === '.') {
          if (hasDot) {
            return null;
          }
          hasDot = true;
          i++;
        } else if (isDigit(c)) {
          i++;
        } else {
          break;
        }
      }
      tokens.push({ type: 'number', value: input.slice(start, i) });
      continue;
    }
    if (isIdentStart(ch)) {
      const start = i;
      i++;
      while (i < n && isIdentPart(input[i])) {
        i++;
      }
      tokens.push({ type: 'ident', value: input.slice(start, i) });
      continue;
    }
    const three = input.slice(i, i + 3);
    if (three === '===' || three === '!==') {
      tokens.push({ type: 'op', value: three });
      i += 3;
      continue;
    }
    const two = input.slice(i, i + 2);
    if (two === '||' || two === '&&' || two === '??' || two === '==' || two === '!=' || two === '<=' || two === '>=' || two === '?.') {
      tokens.push({ type: 'op', value: two });
      i += 2;
      continue;
    }
    if (two === '++' || two === '--' || two === '=>' || two === '//' || two === '/*') {
      return null;
    }
    if ('+-*/%<>!?:'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    if ('()[],.'.includes(ch)) {
      tokens.push({ type: 'punct', value: ch });
      i++;
      continue;
    }
    return null;
  }

  tokens.push({ type: 'eof', value: '' });
  return tokens;
}

/**
 * Class `SafeExpressionParser` implementing a zero-`eval` recursive-descent parser for restricted form expressions.
 * @zh 类 `SafeExpressionParser`，实现零 `eval` 的受限表单表达式递归下降解析器。
 */
class SafeExpressionParser {
  /**
   * Property `pos` (`number`) storing current token cursor (default: `0`).
   * @zh 属性 `pos`（类型：`number`），用于记录当前记号下标（默认值：`0`）。
   */
  private pos = 0;

  /**
   * Property `depth` (`number`) storing current recursion depth (default: `0`).
   * @zh 属性 `depth`（类型：`number`），用于记录当前递归深度（默认值：`0`）。
   */
  private depth = 0;

  /**
   * Creates an instance of `SafeExpressionParser`.
   * @zh 创建 `SafeExpressionParser` 实例。
   * @param tokens - Token stream (`readonly Token[]`) / 记号流（`readonly Token[]`）
   */
  constructor(private readonly tokens: readonly Token[]) {}

  /**
   * Executes `parse` to parse the full token stream into an `ExprNode`.
   * @zh 执行 `parse`，将完整记号流解析为 `ExprNode`。
   * @returns Result of type `ExprNode` / 类型为 `ExprNode` 的返回值
   */
  parse(): ExprNode | null {
    try {
      const node = this.parseConditional();
      if (this.peek().type !== 'eof') {
        return null;
      }
      return node;
    } catch {
      return null;
    }
  }

  /**
   * Executes `enter` to enforce maximum AST nesting depth.
   * @zh 执行 `enter`，递增并校验解析嵌套深度上限。
   */
  private enter(): void {
    this.depth++;
    if (this.depth > MAX_AST_DEPTH) {
      throw new Error('Expression nesting depth exceeded');
    }
  }

  /**
   * Executes `leave` to decrement parser nesting depth.
   * @zh 执行 `leave`，递减解析嵌套深度。
   */
  private leave(): void {
    this.depth--;
  }

  /**
   * Executes `peek` to inspect the current token without consuming it.
   * @zh 执行 `peek`，查看当前记号而不消费。
   * @returns Result of type `Token` / 类型为 `Token` 的返回值
   */
  private peek(): Token {
    return this.tokens[this.pos];
  }

  /**
   * Executes `next` to consume and return the current token.
   * @zh 执行 `next`，消费并返回当前记号。
   * @returns Result of type `Token` / 类型为 `Token` 的返回值
   */
  private next(): Token {
    return this.tokens[this.pos++];
  }

  /**
   * Executes `match` to conditionally consume a matching token.
   * @zh 执行 `match`，在记号匹配时消费并返回 `true`。
   * @param type - type parameter (`TokenType`) / 记号类型参数（`TokenType`）
   * @param value - value parameter (`string`) / 记号值参数（`string`）
   * @returns Result of type `boolean` / 类型为 `boolean` 的返回值
   */
  private match(type: TokenType, value?: string): boolean {
    const t = this.peek();
    if (t.type === type && (value === undefined || t.value === value)) {
      this.pos++;
      return true;
    }
    return false;
  }

  /**
   * Executes `parseConditional` to parse ternary conditional expressions.
   * @zh 执行 `parseConditional`，解析三元条件表达式。
   * @returns Result of type `ExprNode` / 类型为 `ExprNode` 的返回值
   */
  private parseConditional(): ExprNode {
    this.enter();
    try {
      const test = this.parseNullishOr();
      if (this.match('op', '?')) {
        const consequent = this.parseConditional();
        if (!this.match('op', ':')) {
          throw new Error('Expected :');
        }
        const alternate = this.parseConditional();
        return { kind: 'conditional', test, consequent, alternate };
      }
      return test;
    } finally {
      this.leave();
    }
  }

  /**
   * Executes `parseNullishOr` to parse `||` and `??` expressions.
   * @zh 执行 `parseNullishOr`，解析 `||` 与 `??` 表达式。
   * @returns Result of type `ExprNode` / 类型为 `ExprNode` 的返回值
   */
  private parseNullishOr(): ExprNode {
    let left = this.parseAnd();
    while (this.peek().type === 'op' && (this.peek().value === '||' || this.peek().value === '??')) {
      const op = this.next().value as '||' | '??';
      const right = this.parseAnd();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  /**
   * Executes `parseAnd` to parse `&&` expressions.
   * @zh 执行 `parseAnd`，解析 `&&` 表达式。
   * @returns Result of type `ExprNode` / 类型为 `ExprNode` 的返回值
   */
  private parseAnd(): ExprNode {
    let left = this.parseEquality();
    while (this.match('op', '&&')) {
      const right = this.parseEquality();
      left = { kind: 'binary', op: '&&', left, right };
    }
    return left;
  }

  /**
   * Executes `parseEquality` to parse equality comparison expressions.
   * @zh 执行 `parseEquality`，解析相等性比较表达式。
   * @returns Result of type `ExprNode` / 类型为 `ExprNode` 的返回值
   */
  private parseEquality(): ExprNode {
    let left = this.parseRelational();
    while (
      this.peek().type === 'op' &&
      (this.peek().value === '==' ||
        this.peek().value === '!=' ||
        this.peek().value === '===' ||
        this.peek().value === '!==')
    ) {
      const op = this.next().value as '==' | '!=' | '===' | '!==';
      const right = this.parseRelational();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  /**
   * Executes `parseRelational` to parse `<`, `<=`, `>`, `>=` expressions.
   * @zh 执行 `parseRelational`，解析关系比较表达式。
   * @returns Result of type `ExprNode` / 类型为 `ExprNode` 的返回值
   */
  private parseRelational(): ExprNode {
    let left = this.parseAdditive();
    while (
      this.peek().type === 'op' &&
      (this.peek().value === '<' ||
        this.peek().value === '<=' ||
        this.peek().value === '>' ||
        this.peek().value === '>=')
    ) {
      const op = this.next().value as '<' | '<=' | '>' | '>=';
      const right = this.parseAdditive();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  /**
   * Executes `parseAdditive` to parse `+` and `-` expressions.
   * @zh 执行 `parseAdditive`，解析加减表达式。
   * @returns Result of type `ExprNode` / 类型为 `ExprNode` 的返回值
   */
  private parseAdditive(): ExprNode {
    let left = this.parseMultiplicative();
    while (this.peek().type === 'op' && (this.peek().value === '+' || this.peek().value === '-')) {
      const op = this.next().value as '+' | '-';
      const right = this.parseMultiplicative();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  /**
   * Executes `parseMultiplicative` to parse `*`, `/`, and `%` expressions.
   * @zh 执行 `parseMultiplicative`，解析乘除取模表达式。
   * @returns Result of type `ExprNode` / 类型为 `ExprNode` 的返回值
   */
  private parseMultiplicative(): ExprNode {
    let left = this.parseUnary();
    while (
      this.peek().type === 'op' &&
      (this.peek().value === '*' || this.peek().value === '/' || this.peek().value === '%')
    ) {
      const op = this.next().value as '*' | '/' | '%';
      const right = this.parseUnary();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  /**
   * Executes `parseUnary` to parse unary `!`, `+`, `-`, and `typeof` expressions.
   * @zh 执行 `parseUnary`，解析一元运算表达式。
   * @returns Result of type `ExprNode` / 类型为 `ExprNode` 的返回值
   */
  private parseUnary(): ExprNode {
    this.enter();
    try {
      const t = this.peek();
      if (t.type === 'op' && (t.value === '!' || t.value === '+' || t.value === '-')) {
        this.next();
        return { kind: 'unary', op: t.value as '!' | '+' | '-', arg: this.parseUnary() };
      }
      if (t.type === 'ident' && t.value === 'typeof') {
        this.next();
        return { kind: 'unary', op: 'typeof', arg: this.parseUnary() };
      }
      return this.parsePostfix();
    } finally {
      this.leave();
    }
  }

  /**
   * Executes `parsePostfix` to parse member access, indexing, and whitelisted pure calls.
   * @zh 执行 `parsePostfix`，解析成员访问、索引访问与白名单纯函数调用。
   * @returns Result of type `ExprNode` / 类型为 `ExprNode` 的返回值
   */
  private parsePostfix(): ExprNode {
    let node = this.parsePrimary();
    while (true) {
      if (this.match('punct', '.') || this.match('op', '?.')) {
        const optional = this.tokens[this.pos - 1].value === '?.';
        if (optional && this.match('punct', '[')) {
          const index = this.parseConditional();
          if (!this.match('punct', ']')) {
            throw new Error('Expected ]');
          }
          node = { kind: 'index', object: node, index, optional: true };
          continue;
        }
        const propToken = this.peek();
        if (propToken.type !== 'ident') {
          throw new Error('Expected property name');
        }
        this.next();
        if (BLOCKED_PROPERTIES.has(propToken.value)) {
          throw new Error('Blocked property');
        }
        if (node.kind === 'ident' && node.name === 'Math') {
          if (this.match('punct', '(')) {
            if (!ALLOWED_MATH_FUNCTIONS.has(propToken.value)) {
              throw new Error('Blocked Math function');
            }
            node = { kind: 'call', fn: `Math.${propToken.value}`, args: this.parseArguments() };
          } else {
            const constant = MATH_CONSTANTS.get(propToken.value);
            if (constant === undefined) {
              throw new Error('Blocked Math constant');
            }
            node = { kind: 'literal', value: constant };
          }
          continue;
        }
        if (this.match('punct', '(')) {
          if (
            !ALLOWED_STRING_METHODS.has(propToken.value) &&
            !ALLOWED_ARRAY_METHODS.has(propToken.value) &&
            !ALLOWED_NUMBER_METHODS.has(propToken.value)
          ) {
            throw new Error('Blocked method');
          }
          node = {
            kind: 'methodCall',
            object: node,
            method: propToken.value,
            args: this.parseArguments(),
            optional,
          };
        } else {
          node = { kind: 'member', object: node, property: propToken.value, optional };
        }
        continue;
      }
      if (this.match('punct', '[')) {
        const index = this.parseConditional();
        if (!this.match('punct', ']')) {
          throw new Error('Expected ]');
        }
        node = { kind: 'index', object: node, index, optional: false };
        continue;
      }
      if (this.peek().type === 'punct' && this.peek().value === '(') {
        if (node.kind === 'ident' && ALLOWED_GLOBAL_FUNCTIONS.has(node.name)) {
          this.next();
          node = { kind: 'call', fn: node.name, args: this.parseArguments() };
          continue;
        }
        throw new Error('Function calls not allowed');
      }
      break;
    }
    return node;
  }

  /**
   * Executes `parseArguments` to parse a comma-separated argument list ending with `)`.
   * @zh 执行 `parseArguments`，解析以 `)` 结束的参数列表。
   * @returns Result of type `ExprNode[]` / 类型为 `ExprNode[]` 的返回值
   */
  private parseArguments(): ExprNode[] {
    const args: ExprNode[] = [];
    if (this.match('punct', ')')) {
      return args;
    }
    do {
      args.push(this.parseConditional());
    } while (this.match('punct', ','));
    if (!this.match('punct', ')')) {
      throw new Error('Expected )');
    }
    return args;
  }

  /**
   * Executes `parsePrimary` to parse literals, identifiers, arrays, and parenthesized sub-expressions.
   * @zh 执行 `parsePrimary`，解析字面量、标识符、数组与括号子表达式。
   * @returns Result of type `ExprNode` / 类型为 `ExprNode` 的返回值
   */
  private parsePrimary(): ExprNode {
    const t = this.peek();
    if (t.type === 'number') {
      this.next();
      const num = Number(t.value);
      if (!Number.isFinite(num)) {
        throw new Error('Invalid number');
      }
      return { kind: 'literal', value: num };
    }
    if (t.type === 'string') {
      this.next();
      return { kind: 'literal', value: t.value };
    }
    if (t.type === 'ident') {
      this.next();
      if (t.value === 'true') {
        return { kind: 'literal', value: true };
      }
      if (t.value === 'false') {
        return { kind: 'literal', value: false };
      }
      if (t.value === 'null') {
        return { kind: 'literal', value: null };
      }
      if (t.value === 'undefined') {
        return { kind: 'literal', value: undefined };
      }
      if (RESERVED_KEYWORDS.has(t.value) || BLOCKED_IDENTIFIERS.has(t.value)) {
        throw new Error(`Blocked identifier: ${t.value}`);
      }
      return { kind: 'ident', name: t.value };
    }
    if (this.match('punct', '(')) {
      const inner = this.parseConditional();
      if (!this.match('punct', ')')) {
        throw new Error('Expected )');
      }
      return inner;
    }
    if (this.match('punct', '[')) {
      const items: ExprNode[] = [];
      if (!this.match('punct', ']')) {
        do {
          items.push(this.parseConditional());
        } while (this.match('punct', ','));
        if (!this.match('punct', ']')) {
          throw new Error('Expected ]');
        }
      }
      return { kind: 'array', items };
    }
    throw new Error('Unexpected token');
  }
}

/**
 * Executes `readSafeProperty` to safely read a non-blocked, non-function property value.
 * @zh 执行 `readSafeProperty`，安全读取非敏感且非函数类型的属性值。
 * @param obj - obj parameter (`unknown`) / 目标对象参数（`unknown`）
 * @param key - key parameter (`string`) / 属性名参数（`string`）
 * @returns Result of type `unknown` / 类型为 `unknown` 的返回值
 */
function readSafeProperty(obj: unknown, key: string): unknown {
  if (obj === null || obj === undefined || BLOCKED_PROPERTIES.has(key)) {
    return undefined;
  }
  if (typeof obj === 'string') {
    if (key === 'length') {
      return obj.length;
    }
    return /^\d+$/.test(key) ? obj[Number(key)] : undefined;
  }
  if (typeof obj !== 'object') {
    return undefined;
  }
  if (Array.isArray(obj) && key === 'length') {
    return obj.length;
  }
  const value: unknown = (obj as Record<string, unknown>)[key];
  if (typeof value === 'function') {
    return undefined;
  }
  return value;
}

/**
 * Executes `invokeSafeMethod` to run a whitelisted pure method on a string, array, or number.
 * @zh 执行 `invokeSafeMethod`，在字符串、数组或数值上执行白名单内的纯方法。
 * @param target - target parameter (`unknown`) / 目标值参数（`unknown`）
 * @param method - method parameter (`string`) / 方法名参数（`string`）
 * @param args - args parameter (`readonly unknown[]`) / 参数列表（`readonly unknown[]`）
 * @returns Result of type `unknown` / 类型为 `unknown` 的返回值
 */
function invokeSafeMethod(target: unknown, method: string, args: readonly unknown[]): unknown {
  if (typeof target === 'number' && method === 'toFixed') {
    const digits = args[0] === undefined ? 0 : Number(args[0]);
    return digits >= 0 && digits <= 20 ? target.toFixed(digits) : undefined;
  }
  if (typeof target === 'string' && ALLOWED_STRING_METHODS.has(method)) {
    if (!args.every(isSafePrimitive)) {
      return undefined;
    }
    switch (method) {
      case 'trim':
        return target.trim();
      case 'toLowerCase':
        return target.toLowerCase();
      case 'toUpperCase':
        return target.toUpperCase();
      case 'startsWith':
        return target.startsWith(String(args[0]));
      case 'endsWith':
        return target.endsWith(String(args[0]));
      case 'includes':
        return target.includes(String(args[0]));
      case 'indexOf':
        return target.indexOf(String(args[0]));
      case 'slice':
        return target.slice(
          typeof args[0] === 'number' ? args[0] : 0,
          typeof args[1] === 'number' ? args[1] : undefined,
        );
      case 'substring':
        return target.substring(
          typeof args[0] === 'number' ? args[0] : 0,
          typeof args[1] === 'number' ? args[1] : undefined,
        );
      default:
        return undefined;
    }
  }
  if (Array.isArray(target) && ALLOWED_ARRAY_METHODS.has(method)) {
    switch (method) {
      case 'includes':
        return target.includes(args[0]);
      case 'indexOf':
        return target.indexOf(args[0]);
      case 'join': {
        if (args[0] !== undefined && !isSafePrimitive(args[0])) {
          return undefined;
        }
        const sep = args[0] === undefined ? ',' : String(args[0]);
        const parts: string[] = [];
        let totalLen = 0;
        for (let i = 0; i < target.length; i++) {
          const item: unknown = target[i];
          let piece = '';
          if (item !== null && item !== undefined) {
            if (!isSafePrimitive(item)) {
              return undefined;
            }
            piece = String(item);
          }
          totalLen += piece.length + (i > 0 ? sep.length : 0);
          if (totalLen > MAX_STRING_LENGTH) {
            throw new Error('String length limit exceeded');
          }
          parts.push(piece);
        }
        return parts.join(sep);
      }
      default:
        return undefined;
    }
  }
  return undefined;
}

/**
 * Executes `callSafeFunction` to invoke a whitelisted pure global or `Math` helper.
 * @zh 执行 `callSafeFunction`，调用白名单内的纯全局函数或 `Math` 函数。
 * @param fn - fn parameter (`string`) / 函数名称参数（`string`）
 * @param args - args parameter (`readonly unknown[]`) / 参数列表（`readonly unknown[]`）
 * @returns Result of type `unknown` / 类型为 `unknown` 的返回值
 */
function callSafeFunction(fn: string, args: readonly unknown[]): unknown {
  if (!args.every(isSafePrimitive)) {
    return NaN;
  }
  const primitives = args as SafePrimitive[];
  if (fn.startsWith('Math.')) {
    return ALLOWED_MATH_FUNCTIONS.get(fn.slice('Math.'.length))?.(...primitives.map(Number));
  }
  return ALLOWED_GLOBAL_FUNCTIONS.get(fn)?.(...primitives);
}

/**
 * Executes `evaluateNode` to interpret a parsed safe expression AST against an isolated scope.
 * @zh 执行 `evaluateNode`，在隔离作用域内解释执行已解析的安全表达式语法树。
 * @param node - node parameter (`ExprNode`) / 语法树节点参数（`ExprNode`）
 * @param scope - scope parameter (`Record<string, unknown>`) / 变量作用域参数（`Record<string, unknown>`）
 * @param state - state parameter (`EvalState`) / 求值状态参数（`EvalState`）
 * @returns Result of type `unknown` / 类型为 `unknown` 的返回值
 */
function evaluateNode(node: ExprNode, scope: Record<string, unknown>, state: EvalState): unknown {
  if (++state.steps > MAX_EVAL_STEPS) {
    throw new Error('Expression evaluation step budget exceeded');
  }
  switch (node.kind) {
    case 'literal':
      return node.value;
    case 'ident':
      return Object.prototype.hasOwnProperty.call(scope, node.name) ? scope[node.name] : undefined;
    case 'call':
      return callSafeFunction(
        node.fn,
        node.args.map((a) => evaluateNode(a, scope, state)),
      );
    case 'array':
      return node.items.map((item) => evaluateNode(item, scope, state));
    case 'unary': {
      const val = evaluateNode(node.arg, scope, state);
      switch (node.op) {
        case '!':
          return !val;
        case '+':
          return isSafePrimitive(val) ? Number(val) : NaN;
        case '-':
          return isSafePrimitive(val) ? -Number(val) : NaN;
        case 'typeof':
          return typeof val;
      }
      return undefined;
    }
    case 'conditional':
      return evaluateNode(node.test, scope, state)
        ? evaluateNode(node.consequent, scope, state)
        : evaluateNode(node.alternate, scope, state);
    case 'member': {
      const obj = evaluateNode(node.object, scope, state);
      if (obj === null || obj === undefined) {
        if (node.optional || state.shorted === node.object) {
          state.shorted = node;
        }
        return undefined;
      }
      return readSafeProperty(obj, node.property);
    }
    case 'index': {
      const obj = evaluateNode(node.object, scope, state);
      if (obj === null || obj === undefined) {
        if (node.optional || state.shorted === node.object) {
          state.shorted = node;
        }
        return undefined;
      }
      const rawKey = evaluateNode(node.index, scope, state);
      if (typeof rawKey !== 'string' && typeof rawKey !== 'number') {
        return undefined;
      }
      return readSafeProperty(obj, String(rawKey));
    }
    case 'methodCall': {
      const obj = evaluateNode(node.object, scope, state);
      if (obj === null || obj === undefined) {
        if (node.optional || state.shorted === node.object) {
          state.shorted = node;
        }
        return undefined;
      }
      const evaluatedArgs = node.args.map((a) => evaluateNode(a, scope, state));
      return invokeSafeMethod(obj, node.method, evaluatedArgs);
    }
    case 'binary': {
      if (node.op === '&&') {
        const l = evaluateNode(node.left, scope, state);
        return l ? evaluateNode(node.right, scope, state) : l;
      }
      if (node.op === '||') {
        const l = evaluateNode(node.left, scope, state);
        return l ? l : evaluateNode(node.right, scope, state);
      }
      if (node.op === '??') {
        const l = evaluateNode(node.left, scope, state);
        return l !== null && l !== undefined ? l : evaluateNode(node.right, scope, state);
      }
      const l = evaluateNode(node.left, scope, state);
      const r = evaluateNode(node.right, scope, state);
      switch (node.op) {
        case '==':
          return isSafePrimitive(l) && isSafePrimitive(r) ? l == r : l === r;
        case '!=':
          return isSafePrimitive(l) && isSafePrimitive(r) ? l != r : l !== r;
        case '===':
          return l === r;
        case '!==':
          return l !== r;
        case '<':
          if (!isSafePrimitive(l) || !isSafePrimitive(r)) {
            return false;
          }
          return typeof l === 'string' && typeof r === 'string' ? l < r : Number(l) < Number(r);
        case '<=':
          if (!isSafePrimitive(l) || !isSafePrimitive(r)) {
            return false;
          }
          return typeof l === 'string' && typeof r === 'string' ? l <= r : Number(l) <= Number(r);
        case '>':
          if (!isSafePrimitive(l) || !isSafePrimitive(r)) {
            return false;
          }
          return typeof l === 'string' && typeof r === 'string' ? l > r : Number(l) > Number(r);
        case '>=':
          if (!isSafePrimitive(l) || !isSafePrimitive(r)) {
            return false;
          }
          return typeof l === 'string' && typeof r === 'string' ? l >= r : Number(l) >= Number(r);
        case '+': {
          if (!isSafePrimitive(l) || !isSafePrimitive(r)) {
            return NaN;
          }
          if (typeof l === 'string' || typeof r === 'string') {
            const ls = String(l);
            const rs = String(r);
            if (ls.length + rs.length > MAX_STRING_LENGTH) {
              throw new Error('String length limit exceeded');
            }
            return ls + rs;
          }
          return Number(l) + Number(r);
        }
        case '-':
          return isSafePrimitive(l) && isSafePrimitive(r) ? Number(l) - Number(r) : NaN;
        case '*':
          return isSafePrimitive(l) && isSafePrimitive(r) ? Number(l) * Number(r) : NaN;
        case '/':
          return isSafePrimitive(l) && isSafePrimitive(r) ? Number(l) / Number(r) : NaN;
        case '%':
          return isSafePrimitive(l) && isSafePrimitive(r) ? Number(l) % Number(r) : NaN;
      }
    }
  }
}

/**
 * Executes `evalStringExpression` to handle eval string expression.
 * @zh 执行 `evalStringExpression`，用于求值字符串表达式。
 * @param expression - expression parameter (`string`) / 表达式参数（`string`）
 * @param argNames - arg names parameter (`string[]`) / 参数名称列表参数（`string[]`）
 * @returns Result of type `(...args: unknown[]) => unknown` / 类型为 `(...args: unknown[]) => unknown` 的返回值
 */
export function evalStringExpression(
  expression: string,
  argNames: string[],
): ((...args: unknown[]) => unknown) | undefined {
  if (typeof expression !== 'string') {
    return undefined;
  }
  const trimmed = expression.replace(/[;\s]+$/, '').trim();
  if (!trimmed) {
    return undefined;
  }
  const tokens = tokenizeExpression(trimmed);
  const ast = tokens ? new SafeExpressionParser(tokens).parse() : null;
  if (!ast) {
    console.error(`[Form Expression] Blocked or invalid expression: ${expression}`);
    return undefined;
  }
  const safeArgNames = Array.isArray(argNames)
    ? argNames.filter((name) => typeof name === 'string' && !BLOCKED_IDENTIFIERS.has(name))
    : [];

  return (...args: unknown[]): unknown => {
    const scope: Record<string, unknown> = Object.create(null);
    for (let i = 0; i < safeArgNames.length; i++) {
      scope[safeArgNames[i]] = args[i];
    }
    return evaluateNode(ast, scope, { steps: 0, shorted: null });
  };
}

/**
 * Executes `evalExpression` to handle eval expression.
 * @zh 执行 `evalExpression`，用于求值表达式。
 * @param expression - expression parameter (`string | boolean | Function`) / 表达式参数（`string | boolean | Function`）
 * @param thisArg - this arg parameter (`any`) / this参数参数（`any`）
 * @param argVal - arg val parameter (`any`) / 参数值参数（`any`）
 * @returns Result of type `any` / 类型为 `any` 的返回值
 */
export function evalExpression(expression: string | Function | boolean, thisArg, argVal) {
  if (typeof expression === 'function') {
    return expression.apply(thisArg, argVal);
  } else {
    return expression ? true : false;
  }
}

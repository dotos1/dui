/**
 * @fileoverview Module `src/core/angular2parse/visitors/parse-visitor-compiler.ts` providing parse visitor compiler definitions and implementation.
 * @zh 模块文件 `src/core/angular2parse/visitors/parse-visitor-compiler.ts`，提供解析访问器compiler相关的定义与实现。
 */

import {
    AST,
    RecursiveAstVisitor,
    PropertyRead,
    MethodCall,
    KeyedRead,
    ImplicitReceiver,
    LiteralPrimitive,
    Binary,
    Chain,
    Conditional,
    BindingPipe,
    FunctionCall,
    Interpolation,
    KeyedWrite,
    LiteralArray,
    LiteralMap,
    PrefixNot,
    PropertyWrite,
    SafePropertyRead,
    SafeMethodCall,
    Quote
} from '../angular';

const FORBIDDEN_PROPERTIES = new Set(['__proto__', 'constructor', 'prototype']);
const ALLOWED_BINARY_OPS = new Set([
    '==', '===', '!=', '!==', '&&', '||',
    '+', '-', '/', '*', '%', '<', '<=', '>', '>='
]);
const IDENTIFIER_PATTERN = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
const PIPE_NAME_PATTERN = /^[A-Za-z_$][A-Za-z0-9_$-]*$/;

/**
 * Serializes a string literal safely for code generation.
 * @zh 安全序列化字符串字面量，防止代码注入。
 * @param value - String value to serialize (`string`) / 待序列化的字符串（`string`）
 * @returns Escaped JS string literal (`string`) / 转义后的 JS 字符串字面量（`string`）
 */
function serializeStringLiteral(value: string): string {
    return JSON.stringify(value)
        .replace(/\u2028/g, '\\u2028')
        .replace(/\u2029/g, '\\u2029');
}

/**
 * Validates a property or method identifier against the allowlist and forbidden prototype keys.
 * @zh 校验属性或方法标识符是否在白名单内，并阻断原型链敏感属性。
 * @param name - Identifier name (`string`) / 标识符名称（`string`）
 * @param kind - Identifier kind for error reporting (`string`) / 标识符类别（`string`）
 * @returns Escaped JS string literal (`string`) / 转义后的 JS 字符串字面量（`string`）
 */
function assertSafeIdentifier(name: string, kind: string): string {
    if (typeof name !== 'string' || !IDENTIFIER_PATTERN.test(name)) {
        throw new Error(`ParseVisitorCompiler: invalid ${kind} name`);
    }
    if (FORBIDDEN_PROPERTIES.has(name)) {
        throw new Error(`ParseVisitorCompiler: forbidden ${kind} access "${name}"`);
    }
    return serializeStringLiteral(name);
}

/**
 * Validates a pipe name against the allowlist.
 * @zh 校验管道名称是否在白名单内。
 * @param name - Pipe name (`string`) / 管道名称（`string`）
 * @returns Escaped JS string literal (`string`) / 转义后的 JS 字符串字面量（`string`）
 */
function assertSafePipeName(name: string): string {
    if (typeof name !== 'string' || !PIPE_NAME_PATTERN.test(name)) {
        throw new Error(`ParseVisitorCompiler: invalid pipe name`);
    }
    return serializeStringLiteral(name);
}

/**
 * Formats an array of compiled expression fragments as a JS array literal.
 * @zh 将编译后的表达式片段列表格式化为 JS 数组字面量。
 * @param items - Compiled expression items (`unknown[]`) / 编译后的表达式项列表（`unknown[]`）
 * @returns JS array literal string (`string`) / JS 数组字面量字符串（`string`）
 */
function formatExpressionList(items: unknown[]): string {
    return `[${items.map((item) => String(item)).join(', ')}]`;
}

/**
 * Class `ParseVisitorCompiler` encapsulating parse visitor compiler data structures and logic in `src/core/angular2parse/visitors`.
 * @zh 类 `ParseVisitorCompiler`，封装 `src/core/angular2parse/visitors` 中的解析访问器Compiler数据结构与处理逻辑。
 */
export class ParseVisitorCompiler extends RecursiveAstVisitor {

    /**
     * Executes `visitBinary` to handle visit binary.
     * @zh 执行 `visitBinary`，用于访问Binary。
     * @param ast - ast parameter (`Binary`) / 抽象语法树参数（`Binary`）
     * @returns Result of type `string` / 类型为 `string` 的返回值
     */
    override visitBinary(ast: Binary) {
        if (!ALLOWED_BINARY_OPS.has(ast.operation)) {
            throw new Error(`ParseVisitorCompiler: unsupported binary operator "${ast.operation}"`);
        }
        const left = ast.left.visit(this);
        const right = ast.right.visit(this);

        return `(${left} ${ast.operation} ${right})`;
    }

    // TODO
    /**
     * Executes `visitChain` to handle visit chain.
     * @zh 执行 `visitChain`，用于访问Chain。
     * @param ast - ast parameter (`Chain`) / 抽象语法树参数（`Chain`）
     * @returns Result of type `string` / 类型为 `string` 的返回值
     */
    override visitChain(ast: Chain) {
        return formatExpressionList(this.visitAll(ast.expressions));
    }

    /**
     * Executes `visitConditional` to handle visit conditional.
     * @zh 执行 `visitConditional`，用于访问Conditional。
     * @param ast - ast parameter (`Conditional`) / 抽象语法树参数（`Conditional`）
     * @returns Result of type `string` / 类型为 `string` 的返回值
     */
    override visitConditional(ast: Conditional) {
        const condition = ast.condition.visit(this);
        const trueExp = ast.trueExp.visit(this);
        const falseExp = ast.falseExp.visit(this);

        return `(${condition} ? ${trueExp} : ${falseExp})`;
    }

    /**
     * Executes `visitPipe` to handle visit pipe.
     * @zh 执行 `visitPipe`，用于访问管道。
     * @param ast - ast parameter (`BindingPipe`) / 抽象语法树参数（`BindingPipe`）
     * @returns Result of type `string` / 类型为 `string` 的返回值
     */
    override visitPipe(ast: BindingPipe) {
        const pipe = assertSafePipeName(ast.name);
        const args = this.visitAll(ast.args);
        const value = ast.exp.visit(this);
        args.unshift(value);

        return `pipesCache.get(${pipe}).transform.apply(null, ${formatExpressionList(args)})`;
    }

    // TODO
    /**
     * Executes `visitFunctionCall` to handle visit function call.
     * @zh 执行 `visitFunctionCall`，用于访问函数调用。
     * @param ast - ast parameter (`FunctionCall`) / 抽象语法树参数（`FunctionCall`）
     * @returns Result of type `string` / 类型为 `string` 的返回值
     */
    override visitFunctionCall(ast: FunctionCall) {
        const target = ast.target.visit(this);
        const args = formatExpressionList(this.visitAll(ast.args));

        return `((fn) => { if (fn === Function) { throw new Error('ParseVisitorCompiler: forbidden function call'); } const res = fn.apply(fn, ${args}); if (res === Function) { throw new Error('ParseVisitorCompiler: forbidden function call'); } return res; })(${target})`;
    }

    /**
     * Executes `visitImplicitReceiver` to handle visit implicit receiver.
     * @zh 执行 `visitImplicitReceiver`，用于访问ImplicitReceiver。
     * @param ast - ast parameter (`ImplicitReceiver`) / 抽象语法树参数（`ImplicitReceiver`）
     * @returns Result of type `string` / 类型为 `string` 的返回值
     */
    override visitImplicitReceiver(ast: ImplicitReceiver) {
        return `context`;
    }

    /**
     * Executes `visitInterpolation` to handle visit interpolation.
     * @zh 执行 `visitInterpolation`，用于访问Interpolation。
     * @param ast - ast parameter (`Interpolation`) / 抽象语法树参数（`Interpolation`）
     * @returns Result of type `any` / 类型为 `any` 的返回值
     */
    override visitInterpolation(ast: Interpolation) {
        return this.visitAll(ast.expressions)[0];
    }

    /**
     * Executes `visitKeyedRead` to handle visit keyed read.
     * @zh 执行 `visitKeyedRead`，用于访问已键读取。
     * @param ast - ast parameter (`KeyedRead`) / 抽象语法树参数（`KeyedRead`）
     * @returns Result of type `string` / 类型为 `string` 的返回值
     */
    override visitKeyedRead(ast: KeyedRead) {
        const obj = ast.obj.visit(this);
        const key = ast.key.visit(this);

        return `((o, k) => { const ks = typeof k === 'symbol' ? k : String(k); if (ks === '__proto__' || ks === 'constructor' || ks === 'prototype') { throw new Error('ParseVisitorCompiler: forbidden property access'); } const v = o[ks]; if (v === Function) { throw new Error('ParseVisitorCompiler: forbidden property access'); } return v; })(${obj}, ${key})`;
    }

    /**
     * Executes `visitKeyedWrite` to handle visit keyed write.
     * @zh 执行 `visitKeyedWrite`，用于访问已键写入。
     * @param ast - ast parameter (`KeyedWrite`) / 抽象语法树参数（`KeyedWrite`）
     * @returns Result of type `any` / 类型为 `any` 的返回值
     */
    override visitKeyedWrite(ast: KeyedWrite) {
        return null;
    }

    /**
     * Executes `visitLiteralArray` to handle visit literal array.
     * @zh 执行 `visitLiteralArray`，用于访问Literal数组。
     * @param ast - ast parameter (`LiteralArray`) / 抽象语法树参数（`LiteralArray`）
     * @returns Result of type `string` / 类型为 `string` 的返回值
     */
    override visitLiteralArray(ast: LiteralArray) {
        return formatExpressionList(this.visitAll(ast.expressions));
    }

    /**
     * Executes `visitLiteralMap` to handle visit literal map.
     * @zh 执行 `visitLiteralMap`，用于访问Literal映射表。
     * @param ast - ast parameter (`LiteralMap`) / 抽象语法树参数（`LiteralMap`）
     * @returns Result of type `string` / 类型为 `string` 的返回值
     */
    override visitLiteralMap(ast: LiteralMap) {
        const keys = ast.keys;
        const values = this.visitAll(ast.values);
        const entries: string[] = [];

        for (let i = 0, length = keys.length; i < length; i++) {
            const key = String(keys[i]);
            if (FORBIDDEN_PROPERTIES.has(key)) {
                throw new Error(`ParseVisitorCompiler: forbidden literal map key "${key}"`);
            }
            entries.push(`${serializeStringLiteral(key)}: ${String(values[i])}`);
        }

        return `({${entries.join(', ')}})`;
    }

    /**
     * Executes `visitLiteralPrimitive` to handle visit literal primitive.
     * @zh 执行 `visitLiteralPrimitive`，用于访问LiteralPrimitive。
     * @param ast - ast parameter (`LiteralPrimitive`) / 抽象语法树参数（`LiteralPrimitive`）
     * @returns Result of type `any` / 类型为 `any` 的返回值
     */
    override visitLiteralPrimitive(ast: LiteralPrimitive) {
        return typeof ast.value === 'string' ? serializeStringLiteral(ast.value) : ast.value;
    }

    /**
     * Executes `visitMethodCall` to handle visit method call.
     * @zh 执行 `visitMethodCall`，用于访问方法调用。
     * @param ast - ast parameter (`MethodCall`) / 抽象语法树参数（`MethodCall`）
     * @returns Result of type `string` / 类型为 `string` 的返回值
     */
    override visitMethodCall(ast: MethodCall) {
        const methodName = assertSafeIdentifier(ast.name, 'method');
        const receiver = ast.receiver.visit(this);
        const args = formatExpressionList(this.visitAll(ast.args));

        return `((r) => { if (r === Function) { throw new Error('ParseVisitorCompiler: forbidden function call'); } const m = r[${methodName}]; if (m === Function) { throw new Error('ParseVisitorCompiler: forbidden function call'); } const res = m.apply(r, ${args}); if (res === Function) { throw new Error('ParseVisitorCompiler: forbidden function call'); } return res; })(${receiver})`;
    }

    /**
     * Executes `visitPrefixNot` to handle visit prefix not.
     * @zh 执行 `visitPrefixNot`，用于访问前缀Not。
     * @param ast - ast parameter (`PrefixNot`) / 抽象语法树参数（`PrefixNot`）
     * @returns Result of type `string` / 类型为 `string` 的返回值
     */
    override visitPrefixNot(ast: PrefixNot) {
        return `!(${ast.expression.visit(this)})`;
    }

    /**
     * Executes `visitPropertyRead` to handle visit property read.
     * @zh 执行 `visitPropertyRead`，用于访问属性读取。
     * @param ast - ast parameter (`PropertyRead`) / 抽象语法树参数（`PropertyRead`）
     * @returns Result of type `string` / 类型为 `string` 的返回值
     */
    override visitPropertyRead(ast: PropertyRead) {
        const property = assertSafeIdentifier(ast.name, 'property');
        const receiver = ast.receiver.visit(this);

        return `((r) => { const v = r[${property}]; if (v === Function) { throw new Error('ParseVisitorCompiler: forbidden property access'); } return v; })(${receiver})`;
    }

    /**
     * Executes `visitPropertyWrite` to handle visit property write.
     * @zh 执行 `visitPropertyWrite`，用于访问属性写入。
     * @param ast - ast parameter (`PropertyWrite`) / 抽象语法树参数（`PropertyWrite`）
     * @returns Result of type `any` / 类型为 `any` 的返回值
     */
    override visitPropertyWrite(ast: PropertyWrite) {
        return null;
    }

    /**
     * Executes `visitSafePropertyRead` to handle visit safe property read.
     * @zh 执行 `visitSafePropertyRead`，用于访问安全属性读取。
     * @param ast - ast parameter (`SafePropertyRead`) / 抽象语法树参数（`SafePropertyRead`）
     * @returns Result of type `string` / 类型为 `string` 的返回值
     */
    override visitSafePropertyRead(ast: SafePropertyRead) {
        const property = assertSafeIdentifier(ast.name, 'property');
        const receiver = ast.receiver.visit(this);

        return `((r) => { if (r == null) { return undefined; } const v = r[${property}]; if (v === Function) { throw new Error('ParseVisitorCompiler: forbidden property access'); } return v; })(${receiver})`;
    }

    /**
     * Executes `visitSafeMethodCall` to handle visit safe method call.
     * @zh 执行 `visitSafeMethodCall`，用于访问安全方法调用。
     * @param ast - ast parameter (`SafeMethodCall`) / 抽象语法树参数（`SafeMethodCall`）
     * @returns Result of type `string` / 类型为 `string` 的返回值
     */
    override visitSafeMethodCall(ast: SafeMethodCall) {
        const methodName = assertSafeIdentifier(ast.name, 'method');
        const receiver = ast.receiver.visit(this);
        const args = formatExpressionList(this.visitAll(ast.args));

        return `((r) => { if (r == null) { return undefined; } if (r === Function) { throw new Error('ParseVisitorCompiler: forbidden function call'); } const m = r[${methodName}]; if (m === Function) { throw new Error('ParseVisitorCompiler: forbidden function call'); } if (typeof m !== 'function') { return undefined; } const res = m.apply(r, ${args}); if (res === Function) { throw new Error('ParseVisitorCompiler: forbidden function call'); } return res; })(${receiver})`;
    }

    /**
     * Executes `visitAll` to handle visit all.
     * @zh 执行 `visitAll`，用于访问全部。
     * @param asts - asts parameter (`AST[]`) / 抽象语法树参数（`AST[]`）
     * @returns Result of type `any[]` / 类型为 `any[]` 的返回值
     */
    override visitAll(asts: AST[]) {
        return asts.map(ast => ast.visit(this));
    }

    /**
     * Executes `visitQuote` to handle visit quote.
     * @zh 执行 `visitQuote`，用于访问Quote。
     * @param ast - ast parameter (`Quote`) / 抽象语法树参数（`Quote`）
     * @returns Result of type `any` / 类型为 `any` 的返回值
     */
    override visitQuote(ast: Quote) {
        return null;
    }
}
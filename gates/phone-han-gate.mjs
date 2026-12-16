#!/usr/bin/env node
// 手机类中文字面量门（施工图 U1-3）：dui 里「手机类」源码（引用 isPhoneTerminal / is-phone / PhoneTerminal 的 .ts / .html）
// 去掉注释后不得出现中文字面量——手机专属行为的用户可见文字必须走 i18n（src/i18n/dui）。
// console.* 日志行放行；例外只能登记在 ALLOW（文件 + 片段 + 理由）。只读源码、零依赖。
//   node gates/phone-han-gate.mjs [--root <目录>] [--selftest]
import fs from 'node:fs';
import path from 'node:path';

const PHONE_RE = /isPhoneTerminal|is-phone|PhoneTerminal/;
const HAN = /[㐀-鿿]/;
export const ALLOW = [
  // { file: 'src/xxx.ts', contains: '片段', why: '理由' }
];

export function stripComments(src) {
  const blank = (m) => m.replace(/[^\n]/g, '');
  return src.replace(/\/\*[\s\S]*?\*\//g, blank).replace(/<!--[\s\S]*?-->/g, blank).replace(/(^|[^:\w'"`])\/\/[^\n]*/g, (m, a) => a);
}
/** 仅「手机类」文件检查；非手机类文件返回空 */
export function check(src, rel, allow = ALLOW) {
  if (!PHONE_RE.test(src)) return [];
  const bad = [];
  stripComments(src).split('\n').forEach((line, i) => {
    if (!HAN.test(line)) return;
    if (/\bconsole\.(log|debug|info|warn|error)\(/.test(line)) return;
    if (allow.some((a) => a.file === rel && line.includes(a.contains))) return;
    bad.push(`${rel}:${i + 1}: 手机类里的中文字面量（走 i18n，或在 ALLOW 登记理由）：${line.trim().slice(0, 60)}`);
  });
  return bad;
}
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!['node_modules', 'dist', '.angular'].includes(e.name)) walk(p, out); }
    else if (/\.(ts|html)$/.test(e.name) && !/\.spec\.ts$/.test(e.name)) out.push(p);
  }
  return out;
}
function selftest() {
  let fail = 0;
  const allow = [{ file: 'a.ts', contains: '允许', why: 't' }];
  for (const [name, src, file, red] of [
    ['手机类里的中文字面量', `if (isPhoneTerminal()) { x = '请选择'; }`, 'a.ts', true],
    ['非手机类文件不查', `x = '请选择';`, 'a.ts', false],
    ['注释里的中文放行（行注释、块注释、HTML 注释）', `isPhoneTerminal(); // 中文\\n/* 中文 */\\n<!-- 中文 -->`.replace(/\\n/g, '\n'), 'a.ts', false],
    ['行尾紧贴代码的 // 注释放行', `isPhoneTerminal();a=1;//中文`, 'a.ts', false],
    ['console 日志行放行', `isPhoneTerminal(); console.warn('失败', e);`, 'a.ts', false],
    ['白名单放行', `isPhoneTerminal(); x = '允许的';`, 'a.ts', false],
    ['白名单只对登记的文件', `isPhoneTerminal(); x = '允许的';`, 'b.ts', true],
    ['URL 双斜杠不当注释', `isPhoneTerminal(); u = 'http://x/中文';`, 'a.ts', true],
  ]) { const got = check(src, file, allow).length > 0; if (got !== red) { fail++; console.log(`自检失败：${name} 应${red ? '红' : '绿'}，实际${got ? '红' : '绿'}`); } }
  console.log(fail ? `自检失败 ${fail} 项：门不可信` : '自检通过：8 个样本区分力正常');
  return fail;
}
const args = process.argv.slice(2);
if (args.includes('--selftest')) process.exit(selftest() ? 1 : 0);
const i = args.indexOf('--root');
const root = path.resolve(i >= 0 ? args[i + 1] : '.');
const bad = []; let phoneFiles = 0;
for (const f of walk(path.join(root, 'src'))) {
  const t = fs.readFileSync(f, 'utf8'); if (PHONE_RE.test(t)) phoneFiles++;
  bad.push(...check(t, path.relative(root, f).split(path.sep).join('/')));
}
if (bad.length) { console.log(`红  手机类中文字面量：${bad.length} 处\n  ` + bad.join('\n  ')); process.exit(1); }
console.log(`绿  手机类中文字面量：扫描 ${phoneFiles} 个手机类文件，无中文字面量`);

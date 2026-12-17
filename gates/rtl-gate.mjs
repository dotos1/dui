#!/usr/bin/env node
// CSS 物理方向属性「只减不增」门（RTL 地基，2026-12-16 平台负责人定：先做地基，不做全面镜像）。
//
// 统计 scss / css / less 里写死左右方向的声明（属性名精确匹配，inset-inline-*、margin-inline-* 等逻辑属性不计）：
//   margin-left/right、padding-left/right、border-left/right（含 -width/-color/-style）、
//   border-{top,bottom}-{left,right}-radius、float: left|right、text-align: left|right、定位 left: / right:
// 按「文件」登记在被扫仓库根的 .rtl-physical-baseline.json。
//
// 规则：
//   1. 任一文件数量超过基线（新文件基线为 0）即红——把写法挪到别的文件也算新增。
//   2. 数量减少只给提示，请用 --update 调低基线并一起提交（--update 在有任何增加时拒绝写入，基线只能变小）。
//
// 用法：
//   node gates/rtl-gate.mjs [--root <目录>]            检查（CI 用）
//   node gates/rtl-gate.mjs --update                   调低基线
//   node gates/rtl-gate.mjs --init                     首次建立基线（已有基线时拒绝）
//   node gates/rtl-gate.mjs --fix [路径...]            本地自动改写为逻辑属性（见下方说明），随后请 --update
//   node gates/rtl-gate.mjs --list                     列出全部命中位置
//   node gates/rtl-gate.mjs --selftest                 区分力自测
//
// --fix 只改写属性名与 float/text-align 的值（margin-left → margin-inline-start、left → inset-inline-start、
// text-align:left → start、border-top-left-radius → border-start-start-radius 等）；不碰简写值（margin: 0 0 0 4px），
// 改完请人工看一遍：left/right 在 SCSS map 的键里也会被命中，transform: translateX、绝对像素计算等不在本门范围。
//
// 零依赖、只读源码（--fix 除外），Node ≥ 18。

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const BASELINE_FILE = '.rtl-physical-baseline.json';
const EXT = /\.(scss|css|less)$/i;
const SKIP = /(^|\/)(node_modules|dist|\.angular|\.nx|coverage|tmp|vendor|vendors|third[-_]party|cesium)\//i;
// 第三方样式（地图、Monaco、Cropper 等拷贝进仓库的文件）不计；新增第三方样式请在此登记
const SKIP_FILE = /(\.min\.css$|(^|\/)(mapbox-gl|maplibre-gl|cropper|editor\.main)\.(s?css|less)$)/i;

const B = String.raw`(?<![\w$@#.\-])`; // 属性名前不能是标识符字符（排除变量 $x-margin-left、--margin-left、.margin-left）
const RULES = [
  { id: 'margin', re: new RegExp(`${B}margin-(left|right)(?=\\s*:)`, 'g') },
  { id: 'padding', re: new RegExp(`${B}padding-(left|right)(?=\\s*:)`, 'g') },
  { id: 'border', re: new RegExp(`${B}border-(left|right)(-(?:width|color|style))?(?=\\s*:)`, 'g') },
  { id: 'radius', re: new RegExp(`${B}border-(top|bottom)-(left|right)-radius(?=\\s*:)`, 'g') },
  { id: 'float', re: new RegExp(`${B}float\\s*:\\s*(left|right)\\b`, 'g') },
  { id: 'text-align', re: new RegExp(`${B}text-align\\s*:\\s*(left|right)\\b`, 'g') },
  { id: 'position', re: new RegExp(`${B}(left|right)\\s*:(?!:)`, 'g') },
];

function listFiles(root) {
  let files;
  try {
    files = execFileSync('git', ['-C', root, 'ls-files', '-z'], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] })
      .split('\0').filter(Boolean);
  } catch {
    files = [];
    const walk = (dir, rel) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const r = rel ? `${rel}/${e.name}` : e.name;
        if (e.isDirectory()) { if (e.name !== '.git' && e.name !== 'node_modules') walk(path.join(dir, e.name), r); }
        else files.push(r);
      }
    };
    walk(root, '');
  }
  return files.filter(f => EXT.test(f) && !SKIP.test(f) && !SKIP_FILE.test(f)).sort();
}

// 去掉注释（块注释跨行、行注释 //，不动 url(http://…)），保持行号
function stripComments(text) {
  const out = [];
  let inBlock = false;
  for (const raw of text.split(/\r?\n/)) {
    let s = '';
    let i = 0;
    while (i < raw.length) {
      if (inBlock) {
        const e = raw.indexOf('*/', i);
        if (e < 0) { i = raw.length; } else { inBlock = false; i = e + 2; }
      } else if (raw.startsWith('/*', i)) { inBlock = true; i += 2; }
      else if (raw.startsWith('//', i) && (i === 0 || /[\s;{}]/.test(raw[i - 1]))) { i = raw.length; }
      else { s += raw[i++]; }
    }
    out.push(s);
  }
  return out;
}

export function scanText(text) {
  const hits = [];
  stripComments(text).forEach((line, i) => {
    for (const { id, re } of RULES) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(line))) hits.push({ line: i + 1, rule: id, text: m[0].trim() });
    }
  });
  return hits;
}

export function scan(root) {
  const files = {};
  const detail = {};
  for (const f of listFiles(root)) {
    const p = path.join(root, f);
    if (!fs.existsSync(p)) continue;
    const hits = scanText(fs.readFileSync(p, 'utf8'));
    if (hits.length) { files[f] = hits.length; detail[f] = hits; }
  }
  return { files, detail };
}

const total = o => Object.values(o).reduce((a, b) => a + b, 0);

export function compare(base, cur) {
  const up = [], down = [];
  for (const f of new Set([...Object.keys(base), ...Object.keys(cur)])) {
    const b = base[f] || 0, c = cur[f] || 0;
    if (c > b) up.push({ file: f, base: b, cur: c });
    else if (c < b) down.push({ file: f, base: b, cur: c });
  }
  return { up, down };
}

const FIX_PROP = [
  [/(?<![\w$@#.\-])(margin|padding)-left(?=\s*:)/g, '$1-inline-start'],
  [/(?<![\w$@#.\-])(margin|padding)-right(?=\s*:)/g, '$1-inline-end'],
  [/(?<![\w$@#.\-])border-left((?:-width|-color|-style)?)(?=\s*:)/g, 'border-inline-start$1'],
  [/(?<![\w$@#.\-])border-right((?:-width|-color|-style)?)(?=\s*:)/g, 'border-inline-end$1'],
  [/(?<![\w$@#.\-])border-top-left-radius(?=\s*:)/g, 'border-start-start-radius'],
  [/(?<![\w$@#.\-])border-top-right-radius(?=\s*:)/g, 'border-start-end-radius'],
  [/(?<![\w$@#.\-])border-bottom-left-radius(?=\s*:)/g, 'border-end-start-radius'],
  [/(?<![\w$@#.\-])border-bottom-right-radius(?=\s*:)/g, 'border-end-end-radius'],
  [/(?<![\w$@#.\-])float(\s*:\s*)left\b/g, 'float$1inline-start'],
  [/(?<![\w$@#.\-])float(\s*:\s*)right\b/g, 'float$1inline-end'],
  [/(?<![\w$@#.\-])text-align(\s*:\s*)left\b/g, 'text-align$1start'],
  [/(?<![\w$@#.\-])text-align(\s*:\s*)right\b/g, 'text-align$1end'],
  [/(?<![\w$@#.\-])left(\s*:)(?!:)/g, 'inset-inline-start$1'],
  [/(?<![\w$@#.\-])right(\s*:)(?!:)/g, 'inset-inline-end$1'],
];

export function fixText(text) {
  // 注释行原样保留：逐行改写，只改非注释部分（简化：以去注释后是否命中为准，命中行才改）
  const raw = text.split(/\r?\n/);
  const stripped = stripComments(text);
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  return raw.map((line, i) => {
    if (stripped[i] === line) {
      let s = line;
      for (const [re, to] of FIX_PROP) s = s.replace(re, to);
      return s;
    }
    return line; // 含注释的行不自动改，留给人工（--list 可见）
  }).join(eol);
}

function readBaseline(root) {
  const p = path.join(root, BASELINE_FILE);
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function writeBaseline(root, files) {
  const sorted = Object.fromEntries(Object.keys(files).sort().map(k => [k, files[k]]));
  const doc = {
    schema: 1,
    note: '由 gates/rtl-gate.mjs 生成。只能变小：改成逻辑属性后用 --update 调低，不要手工调高。',
    total: total(files),
    files: sorted,
  };
  fs.writeFileSync(path.join(root, BASELINE_FILE), JSON.stringify(doc, null, 2) + '\n');
}

function selftest() {
  const must = (cond, msg) => { if (!cond) { console.error('自测失败：' + msg); process.exit(1); } };
  const n = s => scanText(s).length;
  for (const bad of ['margin-left: 1px', 'padding-right:2px', 'border-left-width: 1px', 'border-right: 1px solid red',
    'border-top-left-radius: 4px', 'float: left', 'text-align:right', 'left: 0', 'right :0', '.a{ margin-left:1px; right:0 }']) {
    must(n(bad) >= 1, '应命中 ' + bad);
  }
  must(n('.a{ margin-left:1px; right:0 }') === 2, '同一行两处应计 2');
  for (const ok of ['margin-inline-start: 1px', 'padding-inline: 2px', 'inset-inline-start: 0', 'text-align: center',
    'float: none', '$margin-left: 1px', '--padding-left: 2px', '.margin-left { color: red }', '// margin-left: 1px',
    '/* float: left */', 'text-align: start', 'border-start-start-radius: 2px', 'transition: left 1s', 'a:hover::left{}']) {
    must(n(ok) === 0, '不应命中 ' + ok);
  }
  must(n('/* a\n margin-left: 1px\n*/\n.b{}') === 0, '块注释内不计');
  must(fixText('.a { margin-left: 1px; text-align: left; left: 0; border-top-left-radius: 2px }') ===
    '.a { margin-inline-start: 1px; text-align: start; inset-inline-start: 0; border-start-start-radius: 2px }', 'fix 结果');
  must(n(fixText('.a { margin-left: 1px; float: right; right: 3px; border-left-color: red }')) === 0, 'fix 后应清零');
  // 端到端：临时仓
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'rtl-gate-'));
  fs.writeFileSync(path.join(d, 'a.scss'), '.a{margin-left:1px}\n');
  fs.mkdirSync(path.join(d, 'node_modules'));
  fs.writeFileSync(path.join(d, 'node_modules/x.css'), '.a{margin-left:1px}\n');
  const s = scan(d);
  must(JSON.stringify(s.files) === '{"a.scss":1}', 'node_modules 应被排除');
  must(compare({ 'a.scss': 1 }, { 'a.scss': 2 }).up.length === 1, '增加应判红');
  must(compare({ 'a.scss': 1 }, { 'b.scss': 1 }).up.length === 1, '新文件应判红');
  must(compare({ 'a.scss': 2 }, { 'a.scss': 1 }).up.length === 0, '减少不判红');
  fs.rmSync(d, { recursive: true, force: true });
  console.log('rtl-gate 自测通过');
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--selftest')) return selftest();
  let root = process.cwd();
  const ri = args.indexOf('--root');
  if (ri >= 0) root = path.resolve(args[ri + 1]);
  const rest = args.filter((a, i) => !a.startsWith('--') && !(ri >= 0 && i === ri + 1));

  if (args.includes('--fix')) {
    const targets = rest.length ? rest.map(r => path.relative(root, path.resolve(root, r))) : listFiles(root);
    let changed = 0;
    for (const f of targets) {
      if (!EXT.test(f) || SKIP.test(f) || SKIP_FILE.test(f)) continue;
      const p = path.join(root, f);
      const a = fs.readFileSync(p, 'utf8');
      const b = fixText(a);
      if (a !== b) { fs.writeFileSync(p, b); changed++; }
    }
    console.log(`已改写 ${changed} 个文件。请人工检查 diff，然后执行 node gates/rtl-gate.mjs --update 调低基线。`);
    return;
  }

  const { files, detail } = scan(root);
  if (args.includes('--list')) {
    for (const f of Object.keys(detail)) for (const h of detail[f]) console.log(`${f}:${h.line}  ${h.rule}  ${h.text}`);
    console.log(`合计 ${total(files)}`);
    return;
  }
  const base = readBaseline(root);
  if (args.includes('--init')) {
    if (base) { console.error('基线已存在，拒绝 --init；要调低请用 --update。'); process.exit(2); }
    writeBaseline(root, files);
    console.log(`已建立基线：${total(files)} 处 / ${Object.keys(files).length} 个文件`);
    return;
  }
  if (!base) { console.error(`缺少 ${BASELINE_FILE}，先执行 --init。`); process.exit(2); }
  const { up, down } = compare(base.files || {}, files);
  if (args.includes('--update')) {
    if (up.length) { console.error('有文件的物理方向属性增加，拒绝调高基线：\n' + up.map(u => `  ${u.file}: ${u.base} -> ${u.cur}`).join('\n')); process.exit(1); }
    writeBaseline(root, files);
    console.log(`基线已更新：${total(base.files || {})} -> ${total(files)}`);
    return;
  }
  if (up.length) {
    console.error('CSS 物理方向属性增加了（应改用逻辑属性：margin-inline-start、padding-inline-end、inset-inline-start、text-align:start、border-start-start-radius 等）：');
    for (const u of up) {
      console.error(`  ${u.file}: ${u.base} -> ${u.cur}`);
      for (const h of (detail[u.file] || [])) console.error(`      第 ${h.line} 行  ${h.text}`);
    }
    console.error('本地可用 npm run rtl:fix 自动改写；确需保留物理方向的，请先与平台负责人确认。');
    process.exit(1);
  }
  console.log(`CSS 物理方向属性：当前 ${total(files)}，基线 ${total(base.files || {})}，未增加。`);
  if (down.length) {
    console.log(`提示：${down.length} 个文件已减少，请执行 npm run rtl:baseline（或 node gates/rtl-gate.mjs --update）调低基线并一起提交。`);
    if (process.env.GITHUB_ACTIONS) console.log('::notice title=RTL 基线可调低::有文件的物理方向属性已减少，请 --update 调低基线');
  }
}

if (import.meta.url === `file://${process.argv[1]}`) main();

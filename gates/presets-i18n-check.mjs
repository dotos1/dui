#!/usr/bin/env node
// 文档站交互示例预设文案语种包校验（T3）。
// 1. projects/testdui/src/i18n/presets 下 12 个语种的键集合一致、占位符一致、无空值；
// 2. module-example-presets.ts 里用到的每个 t('PRESETS.…') 键都在 zh_CN 里有；
// 3. module-example-presets.ts 里用户可见的中文（去掉注释）为 0。
// 用法：node gates/presets-i18n-check.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'projects/testdui/src/i18n/presets');
const SRC = path.join(ROOT, 'projects/testdui/src/app/docs/pages/module-example-page/module-example-presets.ts');
const LANGS = ['zh_CN', 'zh_TW', 'en_US', 'ar_SA', 'de_DE', 'es_419', 'fr_FR', 'id_ID', 'ja_JP', 'ko_KR', 'pt_BR', 'ru_RU'];

// 键里含 "/"（预设 id），解析器只按 "." 分段，所以先按嵌套对象展平
function flatten(o, p, out) {
  for (const [k, v] of Object.entries(o)) {
    const key = p ? `${p}.${k}` : k;
    if (v && typeof v === 'object') flatten(v, key, out);
    else out[key] = v;
  }
  return out;
}
const ph = (s) => (String(s).match(/\{\{\s*\w+\s*\}\}/g) || []).map((x) => x.replace(/\s/g, '')).sort().join(',');

const problems = [];
const data = {};
for (const l of LANGS) {
  const f = path.join(DIR, `${l}.json`);
  if (!fs.existsSync(f)) { problems.push(`缺文件 ${l}.json`); continue; }
  data[l] = flatten(JSON.parse(fs.readFileSync(f, 'utf8')), '', {});
}
const base = data.zh_CN || {};
for (const l of LANGS) {
  if (!data[l]) continue;
  for (const k of Object.keys(base)) {
    if (!(k in data[l])) problems.push(`${l}：缺键 ${k}`);
    else {
      if (!String(data[l][k]).trim()) problems.push(`${l}：空值 ${k}`);
      if (ph(data[l][k]) !== ph(base[k])) problems.push(`${l}：占位符与 zh_CN 不一致 ${k}`);
    }
  }
  for (const k of Object.keys(data[l])) if (!(k in base)) problems.push(`${l}：多出键 ${k}`);
}

const code = fs.readFileSync(SRC, 'utf8');
const used = [...code.matchAll(/t\('(PRESETS\.[^']+)'/g)].map((m) => m[1]);
for (const k of used) if (!(k in base)) problems.push(`代码用到的键 ${k} 在 zh_CN 里没有`);

// 去掉块注释与行注释后统计中文行
const stripped = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const han = stripped.split('\n').filter((l) => /[\u4e00-\u9fff]/.test(l));
if (han.length) problems.push(`module-example-presets.ts 仍有 ${han.length} 行用户可见中文，例如：${han[0].trim()}`);

if (problems.length) {
  console.error(`✗ presets-i18n：${problems.length} 处问题`);
  problems.slice(0, 40).forEach((p) => console.error('    ' + p));
  process.exit(1);
}
console.log(`✓ presets-i18n：${LANGS.length} 个语种各 ${Object.keys(base).length} 键一致，代码引用 ${used.length} 处，写死中文 0 行`);

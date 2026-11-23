#!/usr/bin/env node
// ============================================================
// 檢查所有單元資料（零依賴）
// 用法：node scripts/validate-units.mjs
// 有「錯誤」時會回傳失敗（GitHub Action 會顯示紅色 ✗）
// 檢查規則寫在 js/validate.js，和網站的老師頁共用
// ============================================================
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { validateAll } from '../js/validate.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const unitsDir = join(root, 'units');

function readJSON(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

let index;
try { index = readJSON(join(unitsDir, 'index.json')); }
catch (e) { console.error('✗ 無法讀取 units/index.json：' + e.message); process.exit(1); }

const files = {}, loadErrors = [];
for (const e of Array.isArray(index.units) ? index.units : []) {
  if (!e || !e.file) continue;
  const p = join(unitsDir, e.file);
  if (!existsSync(p)) { loadErrors.push({ unit: e.id, file: e.file, error: '檔案不存在' }); continue; }
  try { files[e.file] = readJSON(p); }
  catch (err) { loadErrors.push({ unit: e.id, file: e.file, error: 'JSON 格式錯誤：' + err.message }); }
}

const res = validateAll(index, files, loadErrors);

for (const [id, s] of Object.entries(res.stats)) {
  console.log(`📘 ${id} ${s.title}${s.published ? '' : '（未發布）'}：文法點 ${s.grammarPoints}、文法題 ${s.grammarQuestions}、單字 ${s.vocabulary}、課文 ${s.paragraphs} 段／${s.blanks} 格`);
}
if (res.warnings.length) {
  console.log(`\n⚠️  提醒 ${res.warnings.length} 項（不影響使用）：`);
  res.warnings.forEach(w => console.log(`  - [${w.unit}] ${w.msg}`));
}
if (res.errors.length) {
  console.log(`\n✗ 錯誤 ${res.errors.length} 項（一定要修）：`);
  res.errors.forEach(w => console.log(`  - [${w.unit}] ${w.msg}`));
  process.exit(1);
}
console.log('\n✓ 資料檢查通過');

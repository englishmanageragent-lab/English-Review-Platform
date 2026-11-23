// ============================================================
// 讀取單元資料（units/index.json 與各單元 JSON）
// 網站所有題目、單字、課文都從這裡來，程式碼不寫死任何單元內容
// ============================================================
import { load, save, norm } from './util.js';

let cache = null; // { index, all: [單元], published: [單元] }

async function getJSON(path) {
  // no-cache：老師更新資料後，學生重新整理就能看到新版
  const r = await fetch(path, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`${path} 讀取失敗（HTTP ${r.status}）`);
  return r.json();
}

/**
 * 讀入全部單元。
 * includeDrafts = true 時（老師頁）也讀未發布單元，並回傳讀取錯誤而不中斷。
 */
export async function loadAll({ includeDrafts = false } = {}) {
  if (cache && !includeDrafts) return cache;
  const index = await getJSON('units/index.json');
  const entries = (index.units || []).filter(e => includeDrafts || e.published);
  const units = [], loadErrors = [], files = {};
  for (const e of entries) {
    try {
      const u = await getJSON('units/' + e.file);
      files[e.file] = u;
      units.push(prepare(u, e));
    } catch (err) {
      loadErrors.push({ entry: e, error: String(err.message || err) });
    }
  }
  const result = { index, units, loadErrors, files, published: units.filter(u => u._entry.published) };
  if (!includeDrafts) cache = result;
  return result;
}

/** 幫每筆資料補上所屬單元，方便之後跨單元混合使用 */
function prepare(u, entry) {
  u._entry = entry;
  u.grammar = u.grammar || [];
  u.grammarQuestions = u.grammarQuestions || [];
  u.vocabulary = u.vocabulary || [];
  u.reading = u.reading || { paragraphs: [], parts: [] };
  u.grammarQuestions.forEach(q => { q.unit = u.id; });
  u.vocabulary.forEach(v => { v.unit = u.id; });
  return u;
}

/** 單元顯示名稱：優先用 index.json 的 title */
export const unitTitle = u => u._entry?.title || `${u.id} ${u.title || ''}`;

/** 依文法點 id 找文法點（可跨單元） */
export function findGrammarPoint(units, id) {
  for (const u of units) { const g = u.grammar.find(x => x.id === id); if (g) return g; }
  return null;
}

/** 依網址參數或上次的選擇，決定要複習哪些單元 */
export function resolveSelection(published, param) {
  const ids = published.map(u => u.id);
  let want = param ? param.split(',').map(s => s.trim()).filter(Boolean) : load('er.units', null);
  want = (want || []).filter(id => ids.includes(id));
  if (!want.length) want = ids.slice(0, 1);
  return want;
}
export const rememberSelection = ids => save('er.units', ids);

/** 單字的「課文中形式」（課文填空的正確答案） */
export const formOf = v => v.form || v.word;

/**
 * 把課文切成段落與片段，挖空處對應到單字。
 * 回傳 [{ n: 段落編號(1起), lines: [{ box: 是否框內句, segs: [文字 或 {blank, vocab}] }] }]
 */
export function parseReading(unit) {
  const byForm = new Map();
  unit.vocabulary.forEach(v => { const k = norm(formOf(v)); if (!byForm.has(k)) byForm.set(k, v); });
  return (unit.reading.paragraphs || []).map((para, pi) => {
    const pieces = String(para).split('|');
    const lines = pieces.map((seg, si) => ({
      // 有 | 時：第一塊與最後一塊是一般文字，中間是課本框內的句子
      box: pieces.length > 1 && si > 0 && si < pieces.length - 1,
      segs: seg.split(/(\[\[.+?\]\])/).filter(s => s !== '').map(part => {
        const m = part.match(/^\[\[(.+)\]\]$/);
        return m ? { blank: m[1], vocab: byForm.get(norm(m[1])) || null } : part;
      }),
    }));
    return { n: pi + 1, lines };
  });
}

/** 課文分段練習的範圍；資料沒寫 parts 就整篇一段 */
export function readingParts(unit) {
  const n = (unit.reading.paragraphs || []).length;
  const parts = (unit.reading.parts || []).filter(p => Array.isArray(p) && p[0] >= 1 && p[1] <= n && p[0] <= p[1]);
  return parts.length ? parts : [[1, n]];
}

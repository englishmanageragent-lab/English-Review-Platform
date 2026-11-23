// ============================================================
// 單元資料檢查規則（老師頁與 scripts/validate-units.mjs 共用同一份）
// 純函式：不碰畫面也不讀檔，給它資料就回傳問題清單
//   錯誤 errors：會讓練習壞掉，一定要修
//   提醒 warnings：不會壞，但可能是打錯字或漏東西
// ============================================================

const norm = t => String(t ?? '').toLowerCase().replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').trim();
const isInt = n => Number.isInteger(n);
const nonEmpty = s => typeof s === 'string' && s.trim() !== '';

/**
 * index：units/index.json 的內容
 * files：{ 'U3.json': 單元內容, ... }（讀不到的檔案不要放進來）
 * loadErrors：[{ file, error }] 讀檔失敗的清單
 * 回傳 { ok, errors:[{unit, msg}], warnings:[{unit, msg}], stats:{ U3: {...} } }
 */
export function validateAll(index, files, loadErrors = []) {
  const errors = [], warnings = [], stats = {};
  const E = (unit, msg) => errors.push({ unit, msg });
  const W = (unit, msg) => warnings.push({ unit, msg });

  // ---------- index.json ----------
  if (!index || typeof index !== 'object') { E('index', 'units/index.json 不是正確的 JSON 物件'); return { ok: false, errors, warnings, stats }; }
  if (index.schemaVersion !== 1) E('index', `schemaVersion 應該是 1（目前是 ${JSON.stringify(index.schemaVersion)}）`);
  if (!Array.isArray(index.units)) { E('index', '缺少 units 陣列'); return { ok: false, errors, warnings, stats }; }

  const seenUnit = new Set(), seenFile = new Set();
  index.units.forEach((e, k) => {
    const where = `index 第 ${k + 1} 筆`;
    if (!nonEmpty(e.id)) E('index', `${where}：缺少 id`);
    else if (seenUnit.has(e.id)) E('index', `${where}：單元 id「${e.id}」重複`);
    seenUnit.add(e.id);
    if (!nonEmpty(e.file)) E('index', `${where}：缺少 file`);
    else if (seenFile.has(e.file)) E('index', `${where}：檔案「${e.file}」重複登記`);
    seenFile.add(e.file);
    if (!nonEmpty(e.title)) W('index', `${where}（${e.id}）：沒有 title，首頁會只顯示代號`);
    if (typeof e.published !== 'boolean') W('index', `${where}（${e.id}）：published 應該是 true 或 false`);
  });
  loadErrors.forEach(le => E(le.unit || 'index', `讀不到檔案 units/${le.file}：${le.error}`));

  // 先收集全部文法點與 id，用來檢查跨單元引用與重複
  const allPoints = new Set();
  const loaded = index.units.filter(e => files[e.file]).map(e => ({ e, u: files[e.file] }));
  loaded.forEach(({ u }) => (u.grammar || []).forEach(g => g && g.id && allPoints.add(g.id)));
  const globalIds = new Map(); // id → 單元，檢查全站重複
  const claimId = (id, unit, kind) => {
    if (!nonEmpty(id)) return;
    if (globalIds.has(id)) E(unit, `${kind} id「${id}」重複（也出現在 ${globalIds.get(id)}）`);
    else globalIds.set(id, unit);
  };

  // ---------- 各單元 ----------
  loaded.forEach(({ e, u }) => {
    const U = e.id || e.file;
    if (u.schemaVersion !== 1) E(U, `schemaVersion 應該是 1（目前是 ${JSON.stringify(u.schemaVersion)}）`);
    if (u.id !== e.id) E(U, `檔案裡的 id「${u.id}」和 index.json 的「${e.id}」不一樣`);
    if (!nonEmpty(u.title)) W(U, '缺少 title');

    // 文法點
    const grammar = Array.isArray(u.grammar) ? u.grammar : (E(U, '缺少 grammar 陣列'), []);
    grammar.forEach((g, k) => {
      const w = `grammar 第 ${k + 1} 筆`;
      if (!nonEmpty(g.id)) { E(U, `${w}：缺少 id`); return; }
      claimId(g.id, U, '文法點');
      if (!g.id.startsWith(u.id + '-')) W(U, `${w}：文法點 id「${g.id}」建議用「${u.id}-G1」這種格式`);
      if (!nonEmpty(g.title)) W(U, `${w}（${g.id}）：缺少 title（成績頁會顯示代號）`);
    });

    // 文法題
    const gq = Array.isArray(u.grammarQuestions) ? u.grammarQuestions : (E(U, '缺少 grammarQuestions 陣列'), []);
    gq.forEach((q, k) => {
      const w = `文法題 ${q.id || '第 ' + (k + 1) + ' 題'}`;
      if (!nonEmpty(q.id)) E(U, `文法題第 ${k + 1} 題：缺少 id`);
      else claimId(q.id, U, '文法題');
      if (!nonEmpty(q.prompt)) E(U, `${w}：缺少題目 prompt`);
      if (!Array.isArray(q.options) || q.options.length !== 4) E(U, `${w}：options 必須剛好 4 個選項（目前 ${Array.isArray(q.options) ? q.options.length : 0} 個）`);
      else {
        if (q.options.some(o => !nonEmpty(o))) E(U, `${w}：有空白的選項`);
        if (new Set(q.options.map(norm)).size !== q.options.length) E(U, `${w}：有重複的選項`);
      }
      if (!isInt(q.answer) || q.answer < 0 || q.answer > 3) E(U, `${w}：answer 必須是 0、1、2、3（0 代表第一個選項），目前是 ${JSON.stringify(q.answer)}`);
      if (!Array.isArray(q.points) || !q.points.length) E(U, `${w}：points 至少要有一個文法點 id`);
      else q.points.forEach(p => { if (!allPoints.has(p)) E(U, `${w}：文法點「${p}」在所有單元的 grammar 裡都找不到`); });
      if (!nonEmpty(q.explanation)) W(U, `${w}：沒有解析 explanation`);
      if (!nonEmpty(q.hint)) W(U, `${w}：沒有提示 hint`);
      if (q.difficulty != null && ![1, 2, 3].includes(q.difficulty)) W(U, `${w}：difficulty 應該是 1、2、3`);
    });

    // 單字
    const vocab = Array.isArray(u.vocabulary) ? u.vocabulary : (E(U, '缺少 vocabulary 陣列'), []);
    const paraCount = (u.reading?.paragraphs || []).length;
    const formMap = new Map();
    vocab.forEach((v, k) => {
      const w = `單字 ${v.word || '第 ' + (k + 1) + ' 個'}`;
      if (!nonEmpty(v.id)) E(U, `單字第 ${k + 1} 個：缺少 id`); else claimId(v.id, U, '單字');
      if (!nonEmpty(v.word)) E(U, `${w}：缺少 word`);
      if (!nonEmpty(v.zh)) E(U, `${w}：缺少中文 zh`);
      if (!['word', 'phrase'].includes(v.type)) W(U, `${w}：type 應該是 word 或 phrase`);
      const form = v.form || v.word;
      if (!nonEmpty(v.form)) W(U, `${w}：沒有 form（會用 word 當作課文填空的答案）`);
      if (nonEmpty(form)) {
        const f = norm(form);
        if (formMap.has(f)) W(U, `${w}：form「${form}」和 ${formMap.get(f)} 一樣，課文填空會分不出是哪一個`);
        else formMap.set(f, v.word);
      }
      if (!nonEmpty(v.sentence)) W(U, `${w}：沒有課文原句 sentence`);
      else {
        const m = v.sentence.match(/\[([^\]]+)\]/g) || [];
        if (m.length !== 1) E(U, `${w}：sentence 要剛好用一組 [ ] 標出課文中的字（目前 ${m.length} 組）`);
        else if (nonEmpty(form) && norm(m[0].slice(1, -1)) !== norm(form)) W(U, `${w}：sentence 標出的「${m[0].slice(1, -1)}」和 form「${form}」不一樣`);
      }
      const l = v.location;
      if (!l || typeof l !== 'object') W(U, `${w}：沒有課文位置 location`);
      else {
        if (!isInt(l.paragraph) || l.paragraph < 1) W(U, `${w}：location.paragraph 應該是 1 以上的整數`);
        else if (paraCount && l.paragraph > paraCount) W(U, `${w}：location.paragraph 是第 ${l.paragraph} 段，但課文只有 ${paraCount} 段`);
        if (l.page == null) W(U, `${w}：location 沒有頁碼 page`);
      }
      if (!nonEmpty(v.why)) W(U, `${w}：沒有解析 why（課文填空會少一段說明）`);
    });

    // 課文
    let blankCount = 0;
    const r = u.reading;
    if (!r || typeof r !== 'object') W(U, '沒有課文 reading（課文填空不能用）');
    else {
      const paras = Array.isArray(r.paragraphs) ? r.paragraphs : (E(U, 'reading.paragraphs 必須是陣列'), []);
      const blanked = new Map();
      paras.forEach((p, k) => {
        if (typeof p !== 'string') { E(U, `課文第 ${k + 1} 段不是文字`); return; }
        const open = (p.match(/\[\[/g) || []).length, close = (p.match(/\]\]/g) || []).length;
        if (open !== close) E(U, `課文第 ${k + 1} 段：[[ 和 ]] 數量不一樣（${open} 個 [[、${close} 個 ]]）`);
        (p.match(/\[\[(.+?)\]\]/g) || []).forEach(t => {
          const word = t.slice(2, -2);
          blankCount++;
          const f = norm(word);
          if (!formMap.has(f)) E(U, `課文第 ${k + 1} 段：挖空字「${word}」在 vocabulary 的 form 裡找不到`);
          if (blanked.has(f)) W(U, `課文第 ${k + 1} 段：「${word}」挖空了不只一次（第 ${blanked.get(f)} 段也有）`);
          else blanked.set(f, k + 1);
        });
      });
      vocab.forEach(v => {
        const f = norm(v.form || v.word);
        if (paras.length && f && !blanked.has(f)) W(U, `單字 ${v.word}：在課文裡沒有被挖空（課文填空不會考到）`);
      });
      if (r.parts != null) {
        if (!Array.isArray(r.parts)) E(U, 'reading.parts 必須是陣列，例如 [[1,3],[4,5]]');
        else {
          r.parts.forEach((pt, k) => {
            if (!Array.isArray(pt) || pt.length !== 2 || !isInt(pt[0]) || !isInt(pt[1])) E(U, `reading.parts 第 ${k + 1} 組格式錯誤，應該像 [1,3]`);
            else if (pt[0] < 1 || pt[1] > paras.length || pt[0] > pt[1]) E(U, `reading.parts 第 ${k + 1} 組 [${pt}] 超出範圍（課文共 ${paras.length} 段）`);
          });
          const covered = new Set();
          r.parts.forEach(pt => { if (Array.isArray(pt)) for (let n = pt[0]; n <= pt[1]; n++) covered.add(n); });
          const miss = paras.map((_, k) => k + 1).filter(n => !covered.has(n));
          if (r.parts.length && miss.length) W(U, `reading.parts 沒有包含第 ${miss.join('、')} 段`);
        }
      }
    }

    stats[U] = {
      title: e.title || u.title || '', published: !!e.published,
      grammarPoints: grammar.length, grammarQuestions: gq.length, vocabulary: vocab.length,
      paragraphs: paraCount, blanks: blankCount, parts: Array.isArray(r?.parts) ? r.parts.length : 0,
    };
  });

  return { ok: errors.length === 0, errors, warnings, stats };
}

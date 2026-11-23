// ============================================================
// 單字卡（玩法來自 reference/vocab-review.html 的單字卡分頁）
// 翻牌、發音、課文原句與位置、還不熟清單、洗牌、只看還不熟
// 回傳給老師：每一次「還不熟／記住了」的點選紀錄
// ============================================================
import { $, esc, shuffle, hl, plain, speak, locText, fmt } from '../util.js';
import { sfx } from '../sound.js';
import { confettiAt, flash } from '../confetti.js';
import { unitTitle } from '../data.js';
import { isWeak, addWeak, removeWeak } from '../weak.js';
import { renderResult } from '../result.js';
import { mountVoicePicker } from '../voice-picker.js';
import { submitAttempt, submitLater } from '../submit.js';

export function render(root, { units, unitIds, params }) {
  document.body.dataset.theme = 'vocab';
  const all = units.flatMap(u => u.vocabulary);
  const titleOf = id => unitTitle(units.find(u => u.id === id));

  let unitFilter = 'all';
  let weakOnly = params.get('weak') === '1' && all.some(v => isWeak(v.id));
  let cards = [], ci = 0;
  let records = [], submitted = false;
  const t0 = Date.now();

  root.innerHTML = `
    <div class="pagehead"><a class="backlink" href="#/home">← 回首頁</a><h1>單字卡 🃏</h1><p>點卡片翻面看中文、課文例句與位置</p></div>
    <div class="filters" id="fFilters"></div>
    <div class="fc-wrap"><div class="fc" id="fc">
      <div class="face front">
        <span class="loc" id="fUnit"></span>
        <div class="fw" id="fWord"></div>
        <div class="muted" id="fPos"></div>
        <div class="row" style="justify-content:center"><button class="say" id="fSay" title="發音">🔊</button></div>
        <div class="tap">點卡片翻面</div>
      </div>
      <div class="face back">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
          <div><div class="muted" id="bWord"></div><div class="bzh" id="bZh"></div></div>
          <button class="say" id="bSay" title="唸課文句子">🔊</button>
        </div>
        <span class="loc" id="bLoc" style="align-self:flex-start"></span>
        <div class="bs" id="bS"></div>
        <div class="bex" id="bEx"></div>
        <div class="tap">點卡片翻回正面</div>
      </div>
    </div></div>
    <div class="know">
      <button class="btn warm" id="kNo">🤔 還不熟</button>
      <button class="btn" id="kYes">😎 記住了</button>
    </div>
    <div class="fcnav">
      <button class="btn ghost" id="fPrev" aria-label="上一張">←</button>
      <span id="fCount" style="font-weight:700"></span>
      <button class="btn ghost" id="fNext" aria-label="下一張">→</button>
    </div>
    <div style="text-align:center;margin-top:12px;display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
      <button class="chip" id="fShuf">🔀 洗牌</button>
      <button class="chip" id="fDone">✅ 完成，送出紀錄（<span id="fRec">0</span>）</button>
    </div>
    <div class="card" id="fVoice" style="margin-top:14px;padding:12px 14px"></div>
    <div id="fResult"></div>`;
  mountVoicePicker($('fVoice'));

  function renderFilters() {
    const weakN = all.filter(v => isWeak(v.id)).length;
    $('fFilters').innerHTML =
      (units.length > 1 ? [['all', '全部'], ...units.map(u => [u.id, u.id])].map(([k, t]) =>
        `<button class="chip${unitFilter === k ? ' on' : ''}" data-u="${esc(k)}">${esc(t)}</button>`).join('') : '') +
      `<span style="flex:1"></span><button class="chip${weakOnly ? ' on' : ''}" id="fWeak">⭐ 只看還不熟的 (${weakN})</button>`;
    $('fFilters').querySelectorAll('[data-u]').forEach(b => b.onclick = () => { sfx.click(); unitFilter = b.dataset.u; refresh(); });
    $('fWeak').onclick = () => {
      sfx.click();
      if (!weakN && !weakOnly) { flash('還沒有不熟的字 👍'); return; }
      weakOnly = !weakOnly; refresh();
    };
  }

  function list() {
    let l = all.filter(v => unitFilter === 'all' || v.unit === unitFilter);
    if (weakOnly) { const w = l.filter(v => isWeak(v.id)); if (w.length) l = w; else weakOnly = false; }
    return l;
  }
  function refresh() { cards = list(); ci = 0; renderFilters(); renderCard(); }

  function renderCard() {
    const fc = $('fc'); fc.classList.remove('flip');
    if (!cards.length) { $('fWord').textContent = '（沒有單字）'; $('fCount').textContent = ''; return; }
    const v = cards[ci];
    $('fUnit').textContent = (isWeak(v.id) ? '⭐ ' : '') + titleOf(v.unit);
    $('fWord').textContent = v.word;
    $('fPos').textContent = (v.pos || '') + (v.type === 'phrase' ? '（片語）' : '');
    $('bWord').textContent = `${v.word}  ${v.pos || ''}`;
    $('bZh').textContent = v.zh;
    $('bLoc').textContent = '📍 ' + locText(v);
    $('bS').innerHTML = hl(v.sentence || '');
    $('bEx').textContent = v.tip ? '💡 ' + v.tip : '';
    $('bEx').style.display = v.tip ? '' : 'none';
    $('fCount').textContent = `${ci + 1} / ${cards.length}`;
    const front = fc.querySelector('.front'); front.style.animation = 'none'; void front.offsetWidth; front.style.animation = 'pop .3s';
  }

  function record(known) {
    const v = cards[ci]; if (!v) return;
    records.push({ v, known, t: Date.now() });
    $('fRec').textContent = records.length;
    submitted = false;
  }

  $('fc').onclick = () => { sfx.flip(); $('fc').classList.toggle('flip'); };
  $('fSay').onclick = e => { e.stopPropagation(); speak(cards[ci]?.word || ''); };
  $('bSay').onclick = e => { e.stopPropagation(); speak(plain(cards[ci]?.sentence || '')); };
  $('fPrev').onclick = () => { sfx.click(); ci = (ci - 1 + cards.length) % cards.length; renderCard(); };
  $('fNext').onclick = () => { sfx.click(); ci = (ci + 1) % cards.length; renderCard(); };
  $('fShuf').onclick = () => { sfx.flip(); cards = shuffle(cards); ci = 0; renderCard(); };
  $('kYes').onclick = () => {
    const v = cards[ci]; if (!v) return;
    record(true); removeWeak(v.id); sfx.ok(); confettiAt($('kYes'), 20);
    ci = (ci + 1) % cards.length; renderFilters(); renderCard();
  };
  $('kNo').onclick = () => {
    const v = cards[ci]; if (!v) return;
    record(false); addWeak(v.id); sfx.click(); flash('⭐ 已加入還不熟');
    ci = (ci + 1) % cards.length; renderFilters(); renderCard();
  };
  $('fDone').onclick = () => {
    if (!records.length) { flash('先按「還不熟／記住了」喔'); return; }
    showResult();
  };

  const onKey = e => {
    if (e.target.tagName === 'INPUT') return;
    if (e.key === 'ArrowRight') $('fNext')?.click();
    if (e.key === 'ArrowLeft') $('fPrev')?.click();
    if (e.key === ' ') { e.preventDefault(); $('fc')?.click(); }
  };
  document.addEventListener('keydown', onKey);

  /** 單字卡的送出資料：每一次點選都是一筆 */
  function payload() {
    const correct = records.filter(r => r.known).length;
    return {
      activity: 'flashcards', units: unitIds, mode: 'practice',
      score: correct, correct, total: records.length, durationSec: (Date.now() - t0) / 1000,
      items: records.map((r, k) => ({
        id: r.v.id, type: 'flashcard', unit: r.v.unit, points: [], word: r.v.word,
        prompt: `${r.v.word} ${r.v.pos || ''} ${r.v.zh}`.trim(), given: r.known ? '記住了' : '還不熟', answer: '',
        correct: r.known, usedHint: false, timeSec: ((r.t - (k ? records[k - 1].t : t0)) / 1000), timedOut: false,
      })),
    };
  }

  function showResult() {
    const p = payload();
    submitted = true;
    const unknown = [...new Map(records.filter(r => !r.known).map(r => [r.v.id, r.v])).values()];
    $('fResult').innerHTML = '';
    const card = renderResult($('fResult'), {
      tag: '單字卡紀錄 🃏', title: '單字卡複習紀錄', unitLabel: '個記住了',
      score: p.correct, correct: p.correct, total: p.total,
      message: unknown.length ? '還不熟的字已經加進清單，下次可以「只看還不熟的」。' : '全部都記住了，太棒了！',
      stats: [['記住了', `${p.correct} 次`], ['還不熟', `${p.total - p.correct} 次`], ['總時間', fmt(p.durationSec)], ['範圍', unitIds.join('＋')]],
      buttonsHtml: `<button class="btn" id="rMore">繼續複習</button><a class="btn ghost" href="#/home">回首頁</a>`,
      reviewHtml: unknown.length ? '<b>還不熟的字</b>' + unknown.map(v => `<div class="ri"><b>${esc(v.word)}</b> <span class="muted">${esc(v.pos || '')}</span> ${esc(v.zh)}<div class="bs" style="margin:6px 0 0">${hl(v.sentence || '')}</div></div>`).join('') : '',
      payload: p,
    });
    records = []; $('fRec').textContent = 0;
    card.querySelector('#rMore').onclick = () => { $('fResult').innerHTML = ''; scrollTo(0, 0); };
    card.scrollIntoView({ behavior: 'smooth' });
  }

  refresh();

  // 離開頁面時：還沒送出的點選紀錄也要送（關分頁時先暫存、下次再送）
  return ({ unloading } = {}) => {
    document.removeEventListener('keydown', onKey);
    if (submitted || !records.length) return;
    if (unloading) submitLater(payload()); else submitAttempt(payload());
  };
}

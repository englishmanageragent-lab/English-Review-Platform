// ============================================================
// 課文填空（玩法來自 reference/vocab-review.html 的課文填空）
// 依 reading.parts 分段；基礎模式點空格再點字，進階模式看原形自己打
// 每填一格立刻判斷對錯並顯示解析；解析放在「剛填那一格的段落下方」
// （不固定在畫面底部，嵌入 Google 協作平台的 iframe 裡也看得到）
// ============================================================
import { $, esc, shuffle, fmt, pick, norm, speak, locText, blankText, OK_WORDS } from '../util.js';
import { sfx } from '../sound.js';
import { confettiAt, flash, shake } from '../confetti.js';
import { unitTitle, parseReading, readingParts, formOf } from '../data.js';
import { addWeak } from '../weak.js';
import { renderResult } from '../result.js';

export function render(root, { units, unitIds, params }) {
  document.body.dataset.theme = 'vocab';
  const withReading = units.filter(u => (u.reading.paragraphs || []).length);
  if (!withReading.length) {
    root.innerHTML = '<div class="card"><h2>所選單元還沒有課文資料</h2><div class="row"><a class="btn" href="#/home">回首頁</a></div></div>';
    return;
  }

  let cu = withReading.find(u => u.id === params.get('unit'))?.id || withReading[0].id; // 目前單元
  let cm = params.get('mode') === 'hard' ? 'hard' : 'easy';  // easy 基礎 / hard 進階
  let cp = 0;        // 第幾部分（-1 = 全文）
  let only = null;   // 只練錯的空格：Set(空格編號)
  let blanks = [], active = 0, finished = false, pts = 0, combo = 0, best = 0;
  let clock = null, tStart = 0, lastJudge = 0;
  let panel = null;  // 解析面板（會移到剛填那一段的下方）

  const unit = () => withReading.find(u => u.id === cu);

  function stopClock() { clearInterval(clock); clock = null; }
  function startClock() {
    if (clock || finished) return;
    tStart = lastJudge = Date.now();
    clock = setInterval(() => { const el = $('cTime'); if (el) el.textContent = fmt((Date.now() - tStart) / 1000); }, 500);
  }

  // ---------- 畫面 ----------
  function build() {
    stopClock(); finished = false; pts = 0; combo = 0; best = 0; tStart = 0;
    const u = unit(), parts = readingParts(u), paras = parseReading(u);
    if (cp >= parts.length) cp = 0;
    const range = cp < 0 ? [1, paras.length] : parts[cp];

    // 計算每部分有幾格
    const countBlanks = r => paras.slice(r[0] - 1, r[1]).reduce((n, p) => n + p.lines.reduce((m, l) => m + l.segs.filter(s => s.blank).length, 0), 0);

    root.innerHTML = `
      <div class="pagehead"><a class="backlink" href="#/home">← 回首頁</a><h1>課文填空 📝</h1><p>${esc(unitTitle(u))}</p></div>
      ${withReading.length > 1 ? `<div class="filters">${withReading.map(x => `<button class="chip${x.id === cu ? ' on' : ''}" data-cu="${esc(x.id)}">${esc(x.id)}</button>`).join('')}</div>` : ''}
      <div class="filters">
        <button class="chip${cm === 'easy' ? ' on' : ''}" data-cm="easy">🟢 基礎</button>
        <button class="chip${cm === 'hard' ? ' on' : ''}" data-cm="hard">🔴 進階</button>
      </div>
      <div class="filters">
        ${parts.map((r, k) => `<button class="chip${k === cp ? ' on' : ''}" data-cp="${k}">📄 第 ${r[0]}–${r[1]} 段・${countBlanks(r)}格</button>`).join('')}
        ${parts.length > 1 ? `<button class="chip${cp < 0 ? ' on' : ''}" data-cp="-1">📚 全文・${countBlanks([1, paras.length])}格</button>` : ''}
      </div>
      <div class="topbar">
        <span class="pill">⏳ <span id="cTime">00:00</span></span>
        <span class="pill">✏️ <span id="cFill">0/0</span></span>
        <span class="pill">🔥 <span id="cCombo">0</span></span>
        <span class="pill">⭐ <span id="cPts">0</span></span>
      </div>
      <div class="bank" id="cBank"></div>
      <div class="card passage" id="cPassage"></div>
      <div id="cDone"></div>`;

    root.querySelectorAll('[data-cu]').forEach(b => b.onclick = () => { sfx.click(); cu = b.dataset.cu; cp = 0; only = null; build(); });
    root.querySelectorAll('[data-cm]').forEach(b => b.onclick = () => { sfx.click(); cm = b.dataset.cm; only = null; build(); });
    root.querySelectorAll('[data-cp]').forEach(b => b.onclick = () => { sfx.click(); cp = +b.dataset.cp; only = null; build(); });

    // 課文
    blanks = [];
    const pas = $('cPassage');
    let tn = 0; // 全文中的空格編號（用來記「只練錯的空格」）
    paras.forEach(para => {
      const inRange = para.n >= range[0] && para.n <= range[1];
      const startTn = tn;
      para.lines.forEach(l => l.segs.forEach(s => { if (s.blank) tn++; }));
      if (!inRange) return;
      tn = startTn;
      const p = document.createElement('p');
      p.innerHTML = `<span class="pn">${para.n}</span>`;
      para.lines.forEach((line, li) => {
        const host = line.box ? document.createElement('span') : p;
        if (line.box) host.className = 'boxl';
        if (!line.box && li > 0) p.appendChild(document.createElement('br'));
        line.segs.forEach(seg => {
          if (typeof seg === 'string') { host.appendChild(document.createTextNode(seg)); return; }
          const myTn = tn++;
          if (only && !only.has(myTn)) { // 不用練的格子直接顯示答案
            const f = document.createElement('span'); f.className = 'fixed'; f.textContent = seg.blank; host.appendChild(f); return;
          }
          const v = seg.vocab || { id: '', word: seg.blank, form: seg.blank, zh: '', pos: '', unit: cu, sentence: '', why: '（資料裡找不到這個字，請老師檢查）' };
          const idx = blanks.length;
          let el;
          if (cm === 'easy') {
            el = document.createElement('button');
            el.className = 'bl empty'; el.textContent = `(${idx + 1})`;
            el.onclick = () => tapBlank(idx);
          } else {
            el = document.createElement('input');
            el.className = 'bl'; el.placeholder = `(${idx + 1})`;
            el.autocomplete = 'off'; el.spellcheck = false;
            el.setAttribute('autocapitalize', 'off'); el.setAttribute('autocorrect', 'off');
            el.oninput = () => startClock();
            el.onfocus = () => { if (!blanks[idx].done) setActive(idx); };
            el.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); submitHard(idx); } };
          }
          blanks.push({ el, v, ans: seg.blank, tn: myTn, para: p, done: false, ok: false, given: '', gain: 0, timeSec: 0 });
          host.appendChild(el);
        });
        if (line.box) p.appendChild(host);
      });
      pas.appendChild(p);
    });

    panel = document.createElement('div');
    panel.className = 'fb ok cfb';
    panel.innerHTML = cm === 'easy'
      ? '<strong>👆 怎麼玩</strong>先點空格，再到上方 Word Bank 點單字。每填一格就會馬上告訴你對錯和解析。'
      : '<strong>⌨️ 怎麼玩</strong>在空格裡打出課文中正確的形式（注意時態、單複數），按 Enter 或上方「確定」，馬上告訴你對錯和解析。';
    pas.prepend(panel);

    renderBank();
    setActive(nextOpen(-1));
    updFill();
  }

  function renderBank() {
    const bk = $('cBank');
    const ctrl = `<span class="ctrl">${cm === 'hard' ? '<button id="cOk">✔ 確定</button>' : ''}<button id="cNextBtn">下一格 →</button><button id="cReset">↺ 重來</button></span>`;
    if (cm === 'easy') {
      bk.innerHTML = `<div class="lbl"><span>Word Bank（點空格 → 點單字）</span>${ctrl}</div><div class="chips" id="cChips"></div>`;
      shuffle(blanks.map(b => b.ans.toLowerCase())).forEach(t => {
        const c = document.createElement('button');
        c.className = 'wb'; c.textContent = t; c.dataset.t = t;
        c.onclick = () => pickWord(c);
        $('cChips').appendChild(c);
      });
    } else {
      bk.innerHTML = `<div class="lbl"><span>Word Bank（原形）</span>${ctrl}</div><div class="chips" id="cChips"></div>`;
      shuffle(blanks.map((b, i) => i)).forEach(i => {
        const c = document.createElement('span');
        c.className = 'wb'; c.style.cursor = 'default'; c.textContent = blanks[i].v.word; c.dataset.i = i;
        $('cChips').appendChild(c);
      });
      $('cOk').onclick = () => { const i = active >= 0 && !blanks[active]?.done ? active : nextOpen(-1); if (i >= 0) submitHard(i); };
    }
    $('cNextBtn').onclick = () => { sfx.click(); goNext(); };
    $('cReset').onclick = () => { sfx.click(); only = null; build(); scrollTo(0, 0); };
  }

  // ---------- 操作 ----------
  function setActive(i) { active = i; blanks.forEach((b, k) => b.el.classList.toggle('active', k === i && !b.done)); }
  function nextOpen(from) {
    for (let k = 1; k <= blanks.length; k++) { const j = (from + k + blanks.length) % blanks.length; if (!blanks[j].done) return j; }
    return -1;
  }
  function goNext() {
    const n = nextOpen(active); if (n < 0) return;
    setActive(n);
    blanks[n].el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    if (cm === 'hard') setTimeout(() => blanks[n].el.focus({ preventScroll: true }), 300);
  }
  function tapBlank(i) {
    const b = blanks[i];
    if (b.done) { explain(b, true); speak(b.ans); return; }
    sfx.click(); setActive(i);
  }
  function pickWord(chip) {
    if (finished) return;
    startClock();
    let i = active;
    if (i < 0 || blanks[i].done) { i = nextOpen(i); if (i < 0) return; setActive(i); }
    judge(i, chip.dataset.t);
  }
  function submitHard(i) {
    const b = blanks[i]; if (b.done || finished) return;
    if (!b.el.value.trim()) { shake(b.el); return; }
    startClock(); judge(i, b.el.value);
  }

  /** 判斷一格對錯 */
  function judge(i, val) {
    const b = blanks[i];
    b.done = true; b.given = val.trim(); b.ok = norm(val) === norm(b.ans);
    b.timeSec = (Date.now() - (lastJudge || Date.now())) / 1000; lastJudge = Date.now();
    b.el.classList.remove('active', 'empty');
    if (cm === 'easy') {
      b.el.textContent = b.ans;
      const right = [...document.querySelectorAll('#cChips .wb:not(.used)')].find(c => c.dataset.t === b.ans.toLowerCase());
      if (right) right.classList.add('used');
    } else {
      b.el.value = b.ans; b.el.readOnly = true;
      b.el.onclick = () => { explain(b, true); speak(b.ans); };
      document.querySelector(`#cChips [data-i="${i}"]`)?.classList.add('used');
    }
    b.el.animate?.([{ transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 220 });
    if (b.ok) {
      combo++; best = Math.max(best, combo);
      b.gain = 100 + (combo >= 3 ? Math.min(combo, 6) * 10 : 0); pts += b.gain;
      b.el.classList.add('ok');
      confettiAt(b.el, combo >= 3 ? 50 : 24);
      if (combo >= 3) { sfx.combo(); flash(`🔥 ${combo} 連擊！`); } else sfx.ok();
    } else {
      combo = 0; b.el.classList.add('miss'); shake(b.el); sfx.bad();
      if (b.v.id) addWeak(b.v.id);
    }
    $('cPts').textContent = pts; $('cCombo').textContent = combo; updFill();
    explain(b, false);
    if (blanks.every(x => x.done)) { setTimeout(finish, 900); return; }
    // 自動跳到下一格（答錯也直接顯示正確答案並往下）
    const n = nextOpen(i); setActive(n);
    if (cm === 'hard' && n >= 0) setTimeout(() => blanks[n].el.focus({ preventScroll: true }), 150);
  }

  /** 解析：放在這一格所在段落的正下方 */
  function explain(b, review) {
    const v = b.v;
    let head = b.ok ? `${pick(OK_WORDS)}${review ? '' : `<span class="plus">+${b.gain}</span>`}`
      : `差一點！你填的是「${esc(b.given)}」，正確答案是「${esc(b.ans)}」`;
    if (review) head = `第 ${blanks.indexOf(b) + 1} 格：${esc(b.ans)} ${b.ok ? '✅' : '❌'}`;
    panel.className = 'fb cfb ' + (b.ok ? 'ok' : 'bad');
    panel.innerHTML = `<strong>${head}</strong>
      <div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start">
        <div><b>${esc(v.word)}</b> <span class="muted">${esc(v.pos || '')}</span> ${esc(v.zh || '')}${norm(b.ans) !== norm(v.word) ? `<span class="muted">（課文用 ${esc(b.ans)}）</span>` : ''}</div>
        <button class="say" title="發音">🔊</button>
      </div>
      ${v.why ? `<div style="margin-top:6px">📖 ${esc(v.why)}</div>` : ''}
      ${v.tip ? `<div class="bex" style="margin-top:6px">💡 ${esc(v.tip)}</div>` : ''}
      ${v.location ? `<div style="margin-top:6px"><span class="loc">📍 ${esc(locText(v))}</span></div>` : ''}
      ${!finished && !review && nextOpen(blanks.indexOf(b)) >= 0 ? '<div class="row"><button class="btn small" data-next>下一格 →</button></div>' : ''}`;
    panel.querySelector('.say').onclick = () => speak(b.ans);
    const nx = panel.querySelector('[data-next]');
    if (nx) nx.onclick = () => { sfx.click(); goNext(); };
    b.para.after(panel);
    replay(panel);
  }
  const replay = el => { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; };

  function updFill() { $('cFill').textContent = `${blanks.filter(b => b.done).length}/${blanks.length}`; }

  // ---------- 完成 ----------
  function finish() {
    finished = true; stopClock();
    const secs = tStart ? (Date.now() - tStart) / 1000 : 0;
    const u = unit(), parts = readingParts(u);
    const ok = blanks.filter(b => b.ok).length, n = blanks.length;
    const wrong = blanks.filter(b => !b.ok);
    if (cm === 'easy') blanks.forEach(b => { const m = document.createElement('span'); m.className = 'mean'; m.textContent = b.v.zh || ''; b.el.appendChild(m); });
    panel.remove();
    const rangeText = cp < 0 ? '全文' : `第 ${parts[cp][0]}–${parts[cp][1]} 段`;
    const hasNext = cp >= 0 && cp < parts.length - 1;

    const card = renderResult($('cDone'), {
      tag: '課文填空完成 🎉', title: '課文填空成績',
      score: pts, correct: ok, total: n,
      stats: [['答對格數', `${ok} / ${n}`], ['總時間', fmt(secs)], ['最高連擊', best + ' 🔥'],
        ['範圍／模式', `${u.id} ${rangeText}／${cm === 'easy' ? '基礎' : '進階'}${only ? '・錯題' : ''}`]],
      sections: '<p class="muted" style="font-size:.88rem">點課文裡的字可以再看解析、聽發音</p>',
      buttonsHtml: `${hasNext ? '<button class="btn" id="rNextPart">下一部分 →</button>' : ''}
        <button class="btn ghost" id="rAgain">這部分重新挑戰</button>
        ${wrong.length ? '<button class="btn warm" id="rWrong">只練錯的空格</button>' : ''}
        <a class="btn ghost" href="#/flashcards?units=${unitIds.join(',')}&weak=1">去單字卡複習</a>`,
      reviewHtml: wrong.length ? '<b>錯題檢討</b>' + wrong.map(b => `<div class="ri"><div><b>${esc(b.v.word)}</b> ${esc(b.v.zh || '')} <span class="muted">${b.v.location ? esc(locText(b.v)) : ''}</span></div>
        <div class="you">你的答案：${esc(b.given)}</div><div class="ans">正確答案：${esc(b.ans)}</div><div class="muted">📖 ${esc(b.v.why || '')}</div></div>`).join('') : '',
      payload: {
        activity: 'cloze', units: [u.id], mode: cm, score: pts, correct: ok, total: n, durationSec: secs,
        items: blanks.map(b => ({
          id: b.v.id || `${u.id}-blank-${b.tn + 1}`, type: 'cloze', unit: u.id, points: [], word: b.v.word,
          prompt: b.v.sentence ? blankText(b.v.sentence) : `${u.id} 第 ${b.tn + 1} 格`,
          given: b.given, answer: b.ans, correct: b.ok, usedHint: false, timeSec: b.timeSec, timedOut: false,
        })),
      },
    });
    card.querySelector('#rAgain').onclick = () => { sfx.click(); only = null; build(); scrollTo(0, 0); };
    card.querySelector('#rNextPart')?.addEventListener('click', () => { sfx.click(); cp++; only = null; build(); scrollTo(0, 0); });
    card.querySelector('#rWrong')?.addEventListener('click', () => { sfx.click(); only = new Set(wrong.map(b => b.tn)); build(); scrollTo(0, 0); });
    card.scrollIntoView({ behavior: 'smooth' });
  }

  build();
  return () => stopClock();
}

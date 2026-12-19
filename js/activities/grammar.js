// ============================================================
// 文法挑戰（玩法來自 reference/grammar-challenge.html）
// 題目來自所選單元的 grammarQuestions，依文法點分關，跨單元對照題放最後一關
// ============================================================
import { $, esc, shuffle, fmt, pick, OK_WORDS, BAD_WORDS, replayPop } from '../util.js';
import { sfx, ac } from '../sound.js';
import { confettiAt, flash, shake } from '../confetti.js';
import { unitTitle, findGrammarPoint } from '../data.js';
import { renderResult, reviewItem } from '../result.js';

const LIMIT = 30; // 挑戰模式每題秒數
const CROSS = '__cross__';

export function render(root, { data, units, unitIds }) {
  document.body.dataset.theme = 'grammar';
  const all = data.published;

  // 文法點屬於哪個單元
  const unitOfPoint = id => (all.find(u => u.grammar.some(g => g.id === id))?.id) || String(id).split('-')[0];
  const pointTitle = id => findGrammarPoint(all, id)?.title || id;

  // ---------- 分關 ----------
  const pool = units.flatMap(u => u.grammarQuestions);
  const stageOf = q => {
    const us = new Set((q.points || []).map(unitOfPoint));
    return us.size > 1 ? CROSS : (q.points?.[0] || '其他');
  };
  // 關卡順序：依單元、文法點在資料中的順序
  const order = units.flatMap(u => u.grammar.map(g => g.id));
  const stageKeys = [...new Set(pool.map(stageOf))].sort((a, b) => {
    const r = k => k === CROSS ? 1e6 : (order.indexOf(k) < 0 ? 1e5 : order.indexOf(k));
    return r(a) - r(b);
  });
  const stageName = k => `第 ${stageKeys.indexOf(k) + 1} 關｜${k === CROSS ? '跨單元對照' : pointTitle(k)}`;

  let limit = LIMIT, count = pool.length > 20 ? 20 : 'all';

  // ---------- 開始畫面 ----------
  function startScreen() {
    root.innerHTML = `
      <div class="card">
        <span class="tag">${units.map(u => esc(u.id)).join(' ＋ ')} 文法</span>
        <h1>文法挑戰 ⚡</h1>
        <p class="muted" style="margin:0 0 8px">${units.map(u => esc(unitTitle(u))).join('<br>')}</p>
        ${pool.length ? `
        <ul class="rules">
          <li>題庫共 ${pool.length} 題，分成 ${stageKeys.length} 關：${stageKeys.map(k => esc(stageName(k).split('｜')[1])).join('、')}</li>
          <li>答對可得 100 分，答得越快加分越多，連續答對還有連擊加分</li>
          <li>提示可以用，但該題的加分會減半</li>
          <li>完成後成績會自動送給老師，也可以截圖成績頁</li>
        </ul>
        <div><b>題數</b></div>
        <div class="modes" id="counts">
          ${[10, 20].filter(n => n < pool.length).map(n => `<button class="mode" data-n="${n}">${n} 題<span>隨機抽題</span></button>`).join('')}
          <button class="mode" data-n="all">全部 ${pool.length} 題<span>完整挑戰</span></button>
        </div>
        <div style="margin-top:10px"><b>計時模式</b></div>
        <div class="modes" id="modes">
          <button class="mode" data-t="${LIMIT}">⏱️ 挑戰模式<span>每題限時 ${LIMIT} 秒，越快分數越高</span></button>
          <button class="mode" data-t="0">🐢 練習模式<span>不限時，只記錄總時間</span></button>
        </div>
        <div class="row"><button class="btn" id="go">開始挑戰</button><a class="btn ghost" href="#/home">回首頁</a></div>`
        : `<p>所選單元還沒有文法題。</p><div class="row"><a class="btn" href="#/home">回首頁</a></div>`}
      </div>`;
    if (!pool.length) return;
    const sync = () => {
      root.querySelectorAll('#counts .mode').forEach(b => b.classList.toggle('on', b.dataset.n === String(count)));
      root.querySelectorAll('#modes .mode').forEach(b => b.classList.toggle('on', +b.dataset.t === limit));
    };
    if (![...root.querySelectorAll('#counts .mode')].some(b => b.dataset.n === String(count))) count = 'all';
    root.querySelectorAll('#counts .mode').forEach(b => b.onclick = () => { sfx.click(); count = b.dataset.n === 'all' ? 'all' : +b.dataset.n; sync(); });
    root.querySelectorAll('#modes .mode').forEach(b => b.onclick = () => { sfx.click(); limit = +b.dataset.t; sync(); });
    sync();
    $('go').onclick = () => { ac(); start(choose(count)); };
  }

  /** 依各關比例抽題，關卡順序不變、關內順序打亂 */
  function choose(n) {
    const groups = stageKeys.map(k => shuffle(pool.filter(q => stageOf(q) === k)));
    if (n === 'all' || n >= pool.length) return groups.flat();
    // 題數夠的話，每一關至少 1 題（跨單元對照題才不會被抽不到）
    const base = n >= groups.length ? 1 : 0;
    const rest = n - base * groups.length, restPool = pool.length - base * groups.length;
    const exact = groups.map(g => base + (g.length - base) / restPool * rest);
    const take = exact.map(Math.floor);
    let left = n - take.reduce((a, b) => a + b, 0);
    exact.map((x, i) => [x - Math.floor(x), i]).sort((a, b) => b[0] - a[0])
      .forEach(([, i]) => { if (left > 0 && take[i] < groups[i].length) { take[i]++; left--; } });
    return groups.flatMap((g, i) => g.slice(0, take[i]));
  }

  // ---------- 作答 ----------
  let set = [], i = 0, correct = 0, pts = 0, combo = 0, best = 0, answered = false, usedHint = false;
  let opts = [], records = [], tStart = 0, totalTimer = null, qTimer = null, qStart = 0, qLeft = 0, lastTick = 0;

  function start(list) {
    sfx.start();
    set = list; i = 0; correct = 0; pts = 0; combo = 0; best = 0; records = [];
    root.innerHTML = `
      <div class="topbar">
        <span class="pill">⏳ <span id="gTotal">00:00</span></span>
        <span class="pill">🔥 <span id="gCombo">0</span></span>
        <span class="pill">⭐ <span id="gPts">0</span></span>
        <a class="pill" href="#/home" style="color:#fff;text-decoration:none">✕ 離開</a>
      </div>
      <div class="card" id="quiz">
        <div class="progress"><div class="bar" id="gBar"></div></div>
        <div class="meta"><span id="gCount"></span><span id="gSec"></span></div>
        <div id="gTimer" class="${limit ? '' : 'hidden'}">
          <div class="tbar"><div class="tfill" id="gFill"></div></div>
          <div class="meta"><span></span><span id="gLeft"></span></div>
        </div>
        <p class="prompt" id="gPrompt"></p>
        <div class="opts" id="gOpts"></div>
        <div class="hint hidden" id="gHint"></div>
        <div class="fb" id="gFb"></div>
        <div class="row">
          <button class="btn ghost" id="gHintBtn">💡 提示</button>
          <button class="btn" id="gNext" disabled>下一題 →</button>
        </div>
      </div>`;
    tStart = Date.now();
    clearInterval(totalTimer);
    totalTimer = setInterval(() => { const el = $('gTotal'); if (el) el.textContent = fmt((Date.now() - tStart) / 1000); }, 500);
    $('gHintBtn').onclick = () => { if (answered) return; usedHint = true; sfx.click(); $('gHint').classList.remove('hidden'); $('gHintBtn').disabled = true; };
    $('gNext').onclick = () => { if (!answered) return; sfx.click(); i++; if (i < set.length) { show(); fitQ(); } else finish(); };
    show(); fitQ();
  }

  /** 新題目出現時，讓 A–D 選項整組都在畫面內（不用自己往下滑） */
  function fitQ() {
    scrollTo(0, 0);
    requestAnimationFrame(() => {
      const last = document.querySelector('#gOpts .opt:last-child');
      const bar = document.querySelector('#quiz > .row:last-child');
      if (!last) return;
      const over = last.getBoundingClientRect().bottom - (innerHeight - (bar ? bar.offsetHeight : 0) - 8);
      if (over > 0) scrollTo(0, Math.min(over, document.querySelector('#quiz').getBoundingClientRect().top + scrollY - 4));
    });
  }

  function show() {
    const q = set[i];
    answered = false; usedHint = false; lastTick = 0;
    opts = shuffle(q.options.map((t, k) => k)); // 選項隨機排序（記原本索引）
    replayPop($('quiz'));
    $('gBar').style.width = (i / set.length * 100) + '%';
    $('gCount').textContent = `第 ${i + 1} / ${set.length} 題`;
    $('gSec').textContent = stageName(stageOf(q));
    $('gPrompt').textContent = q.prompt;
    const box = $('gOpts'); box.innerHTML = '';
    opts.forEach((orig, k) => {
      const b = document.createElement('button');
      b.className = 'opt';
      b.innerHTML = `<b>${'ABCD'[k]}</b><span></span>`;
      b.lastChild.textContent = q.options[orig];
      b.onclick = () => choose_(orig, b);
      box.appendChild(b);
    });
    $('gHint').classList.add('hidden'); $('gHint').textContent = '💡 ' + (q.hint || '這題沒有提示，加油！');
    $('gHintBtn').disabled = false;
    $('gFb').className = 'fb'; $('gFb').innerHTML = '';
    $('gNext').disabled = true; $('gNext').textContent = i === set.length - 1 ? '看成績 🏁' : '下一題 →';
    clearInterval(qTimer); qStart = Date.now();
    if (limit) {
      qLeft = limit; updT();
      qTimer = setInterval(() => {
        qLeft = Math.max(0, limit - (Date.now() - qStart) / 1000); updT();
        const s = Math.ceil(qLeft);
        if (s <= 5 && s > 0 && s !== lastTick) { lastTick = s; sfx.tick(); }
        if (qLeft <= 0) { clearInterval(qTimer); choose_(-1, null); }
      }, 100);
    }
  }

  function updT() {
    const p = qLeft / limit * 100, f = $('gFill'); if (!f) return;
    f.style.width = p + '%';
    f.style.background = p > 50 ? 'var(--ok)' : p > 20 ? 'var(--gold)' : 'var(--bad)';
    $('gLeft').textContent = Math.ceil(qLeft) + ' 秒';
  }

  /** 作答（orig = -1 表示時間到） */
  function choose_(orig, btn) {
    if (answered) return;
    answered = true; clearInterval(qTimer);
    const q = set[i], timedOut = orig < 0, ok = orig === q.answer;
    const bs = $('gOpts').children;
    for (const x of bs) x.disabled = true;
    bs[opts.indexOf(q.answer)].classList.add('ok');
    const fb = $('gFb');
    const letter = 'ABCD'[opts.indexOf(q.answer)];
    if (ok) {
      correct++; combo++; best = Math.max(best, combo);
      let speed = limit ? Math.round(50 * qLeft / limit) : 0;
      if (usedHint) speed = Math.round(speed / 2);
      const gain = 100 + speed + (combo >= 3 ? Math.min(combo, 6) * 10 : 0);
      pts += gain;
      fb.className = 'fb ok'; fb.innerHTML = `<strong>${pick(OK_WORDS)}<span class="plus">+${gain}</span></strong>`;
      confettiAt(btn, combo >= 3 ? 60 : 28);
      if (combo >= 3) { sfx.combo(); flash(`🔥 ${combo} 連擊！`); } else sfx.ok();
    } else {
      combo = 0;
      if (btn) btn.classList.add('bad');
      timedOut ? sfx.timeup() : sfx.bad();
      shake($('quiz'));
      fb.className = 'fb bad';
      fb.innerHTML = `<strong>${timedOut ? '⏰ 時間到！' : pick(BAD_WORDS)} 正確答案是 ${letter}</strong>`;
    }
    fb.appendChild(document.createTextNode(q.explanation || ''));
    records.push({ q, given: timedOut ? '' : q.options[orig], ok, usedHint, timedOut, timeSec: (Date.now() - qStart) / 1000 });
    $('gPts').textContent = pts; $('gCombo').textContent = combo;
    $('gNext').disabled = false; $('gHintBtn').disabled = true;
  }

  // ---------- 成績 ----------
  function finish() {
    clearInterval(totalTimer); clearInterval(qTimer);
    const secs = (Date.now() - tStart) / 1000;
    const wrong = records.filter(r => !r.ok);

    // 各文法點答對率（一題有兩個文法點時，兩個都算）
    const per = {};
    records.forEach(r => (r.q.points || []).forEach(p => { per[p] = per[p] || { c: 0, n: 0 }; per[p].n++; if (r.ok) per[p].c++; }));
    const pointRows = Object.keys(per).map(p => `<div class="secrow"><span>${esc(p)} ${esc(pointTitle(p))}</span><span>${per[p].c} / ${per[p].n}</span></div>`).join('');

    root.innerHTML = '';
    const card = renderResult(root, {
      tag: '文法挑戰完成 🎉', title: '文法挑戰成績',
      score: pts, correct, total: records.length,
      stats: [['答對題數', `${correct} / ${records.length}`], ['總時間', fmt(secs)], ['最高連擊', best + ' 🔥'],
        ['範圍／模式', `${unitIds.join('＋')}／${limit ? '挑戰' : '練習'}${set.length < pool.length ? `・${set.length}題` : ''}`]],
      sections: `<div class="secs"><b>各文法點答對率</b>${pointRows}</div>`,
      buttonsHtml: `<button class="btn" id="rAgain">重新挑戰</button>${wrong.length ? '<button class="btn ghost" id="rWrong">只練錯的題目</button>' : ''}<a class="btn ghost" href="#/home">回首頁</a>`,
      reviewHtml: wrong.length ? '<b>錯題檢討</b>' + wrong.map(r => reviewItem({
        q: esc(r.q.prompt), you: r.timedOut ? '（時間到，未作答）' : r.given, ans: r.q.options[r.q.answer], ex: esc(r.q.explanation || ''),
      })).join('') : '',
      payload: {
        activity: 'grammar', units: unitIds, mode: limit ? 'challenge' : 'practice',
        score: pts, correct, total: records.length, durationSec: secs,
        items: records.map(r => ({
          id: r.q.id, type: 'grammar', unit: r.q.unit, points: r.q.points || [], word: '',
          prompt: r.q.prompt, given: r.given, answer: r.q.options[r.q.answer],
          correct: r.ok, usedHint: r.usedHint, timeSec: r.timeSec, timedOut: r.timedOut,
        })),
      },
    });
    card.querySelector('#rAgain').onclick = () => startScreen();
    const w = card.querySelector('#rWrong');
    if (w) w.onclick = () => start(wrong.map(r => r.q));
    scrollTo(0, 0);
  }

  startScreen();
  return () => { clearInterval(totalTimer); clearInterval(qTimer); };
}

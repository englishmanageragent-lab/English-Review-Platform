// ============================================================
// 單字挑戰（玩法來自 reference/vocab-review.html 的單字挑戰）
// 20 題混合題型：句中字義、課文填空、看中文選英文、看英文選中文、拼字（少量）
// 選項一律小寫，避免用大寫字母猜出句首答案
// ============================================================
import { $, esc, shuffle, fmt, pick, norm, speak, hl, blankHtml, blankText, plain, locText, OK_WORDS, replayPop } from '../util.js';
import { sfx, ac } from '../sound.js';
import { confettiAt, flash, shake } from '../confetti.js';
import { formOf } from '../data.js';
import { isWeak, addWeak } from '../weak.js';
import { renderResult } from '../result.js';

const N = 20;
const LABEL = { ctx: '句中字義', cloze: '課文填空', zh2en: '看中文選英文', en2zh: '看英文選中文', spell: '拼字', loc: '課文位置' };

export function render(root, { units, unitIds }) {
  document.body.dataset.theme = 'vocab';
  const all = units.flatMap(u => u.vocabulary).filter(v => v.word && v.zh);
  const lower = s => String(s).toLowerCase();
  const inS = v => (String(v.sentence || '').match(/\[(.+?)\]/) || [])[1] || formOf(v);
  const isPhrase = v => v.type === 'phrase';
  const locKey = v => `${v.unit} 第 ${v.location?.paragraph ?? '?'} 段`;

  let limit = 20, weakOnly = false;

  /** 挑干擾選項：先找同類（片語配片語、同詞性），不夠再補 */
  function distractors(v, n, pred, key) {
    const seen = new Set([key(v)]);
    const out = [];
    for (const x of [...shuffle(all.filter(x => x !== v && pred(x))), ...shuffle(all.filter(x => x !== v))]) {
      const k = key(x);
      if (!seen.has(k)) { seen.add(k); out.push(x); }
      if (out.length >= n) break;
    }
    return out;
  }

  /** 為一個單字出一題（題型隨機，比例與舊版相同） */
  function makeQ(v) {
    const types = ['ctx', 'ctx', 'ctx', 'ctx', 'cloze', 'cloze', 'zh2en', 'en2zh', 'en2zh', 'spell'];
    let t = pick(types);
    if (t === 'spell' && /…|\.\.\./.test(v.word)) t = 'cloze';
    if ((t === 'cloze' || t === 'ctx') && !v.sentence) t = 'en2zh';
    const locKeys = [...new Set(all.map(locKey))];
    if (t === 'loc' && (locKeys.length < 4 || !v.location)) t = 'en2zh';
    const sameKind = x => isPhrase(x) === isPhrase(v);

    if (t === 'ctx') {
      const d = distractors(v, 3, x => sameKind(x) && (isPhrase(v) || (x.pos || '')[0] === (v.pos || '')[0]), x => x.zh);
      return { t, v, prompt: `What does the underlined word mean here?<div class="bs">${hl(v.sentence)}</div><span class="loc">📍 ${esc(locText(v))}</span>`,
        text: `句中字義：${plain(v.sentence)}（${inS(v)}）`,
        opts: shuffle([v.zh, ...d.map(x => x.zh)]), ans: v.zh, hint: v.en ? `Meaning: ${v.en}` : `Base form: ${v.word}`, say: plain(v.sentence) };
    }
    if (t === 'cloze') {
      const d = distractors(v, 3, x => sameKind(x) && (isPhrase(v) || (x.pos || '')[0] === (v.pos || '')[0]), x => lower(inS(x)));
      return { t, v, prompt: `Choose the best word for the blank:<div class="bs">${blankHtml(v.sentence)}</div><span class="loc">📍 ${esc(locText(v))}</span>`,
        text: `選出適合填入空格的字：${blankText(v.sentence)}`,
        opts: shuffle([inS(v), ...d.map(inS)].map(lower)), ans: lower(inS(v)), hint: v.en ? `Meaning: ${v.en}` : `It starts with “${lower(inS(v))[0]}”.` };
    }
    if (t === 'zh2en') {
      const d = distractors(v, 3, sameKind, x => lower(x.word));
      return { t, v, prompt: `<span class="big">${esc(v.zh)}</span> <span class="muted">${esc(v.pos || '')}</span>`, text: `${v.zh} ${v.pos || ''}`.trim(),
        opts: shuffle([v.word, ...d.map(x => x.word)].map(lower)), ans: lower(v.word), hint: `It starts with “${lower(v.word)[0]}”.${v.en ? ' Meaning: ' + v.en : ''}` };
    }
    if (t === 'en2zh') {
      const d = distractors(v, 3, sameKind, x => x.zh);
      return { t, v, prompt: `<span class="big">${esc(v.word)}</span> <span class="muted">${esc(v.pos || '')}</span>`, text: `${v.word} ${v.pos || ''}`.trim(),
        opts: shuffle([v.zh, ...d.map(x => x.zh)]), ans: v.zh, hint: v.en ? `Meaning: ${v.en}` : `Sentence: ${plain(v.sentence || '')}`, say: v.word };
    }
    if (t === 'spell') {
      const w = v.word;
      return { t, v, prompt: `拼出這個字（原形）：<span class="big">${esc(v.zh)}</span> <span class="muted">${esc(v.pos || '')}</span><div style="margin-top:6px">第一個字母：<b class="big">${esc(w[0])}</b></div>${v.sentence ? `<div class="bs">${blankHtml(v.sentence)}</div>` : ''}`,
        text: `拼字：${v.zh} ${v.pos || ''}`.trim(), ans: w,
        hint: `${w[0]} ${w.slice(1).replace(/[a-z]/gi, '_ ')} (${w.replace(/[^a-z]/gi, '').length} letters)${v.en ? ' · ' + v.en : ''}` };
    }
    const others = shuffle(locKeys.filter(k => k !== locKey(v))).slice(0, 3);
    return { t: 'loc', v, prompt: `<span class="big">${esc(v.word)}</span>（${esc(v.zh)}）出現在課文的哪一段？`, text: `${v.word}（${v.zh}）出現在課文的哪一段？`,
      opts: shuffle([locKey(v), ...others]), ans: locKey(v), hint: `課文：${plain(v.sentence || '')}` };
  }

  // ---------- 開始畫面 ----------
  function startScreen() {
    const weakN = all.filter(v => isWeak(v.id)).length;
    if (!weakN) weakOnly = false;
    root.innerHTML = `
      <div class="card">
        <span class="tag">${unitIds.join(' ＋ ')} 單字</span>
        <h1>單字挑戰 ⚡</h1>
        <p class="muted" style="margin:0 0 8px">題型混合：句中字義、課文填空、看中文選英文、看英文選中文、拼字（少量，有第一個字母提示）</p>
        <ul class="rules">
          <li>每回 ${N} 題，範圍是所選單元的 ${all.length} 個單字</li>
          <li>答對可得 100 分，答得越快加分越多，連續答對還有連擊加分</li>
          <li>答錯的字會自動加進「還不熟」清單</li>
          <li>完成後成績會自動送給老師，也可以截圖成績頁</li>
        </ul>
        ${weakN ? `<label class="unit-opt${weakOnly ? ' on' : ''}" id="wkLab"><input type="checkbox" id="wk"${weakOnly ? ' checked' : ''}><div><b>⭐ 只考還不熟的字</b><small>目前 ${weakN} 個</small></div></label>` : ''}
        <div style="margin-top:10px"><b>計時模式</b></div>
        <div class="modes" id="vModes">
          <button class="mode" data-t="20">⏱️ 挑戰模式<span>每題 20 秒（拼字題 30 秒）</span></button>
          <button class="mode" data-t="0">🐢 練習模式<span>不限時，只記錄總時間</span></button>
        </div>
        <div class="row"><button class="btn" id="vGo"${all.length < 4 ? ' disabled' : ''}>開始挑戰</button><a class="btn ghost" href="#/home">回首頁</a></div>
        ${all.length < 4 ? '<p class="err">單字太少（至少要 4 個）</p>' : ''}
      </div>`;
    const sync = () => root.querySelectorAll('#vModes .mode').forEach(b => b.classList.toggle('on', +b.dataset.t === limit));
    root.querySelectorAll('#vModes .mode').forEach(b => b.onclick = () => { sfx.click(); limit = +b.dataset.t; sync(); });
    sync();
    if ($('wk')) $('wk').onchange = () => { sfx.click(); weakOnly = $('wk').checked; $('wkLab').classList.toggle('on', weakOnly); };
    $('vGo').onclick = () => { ac(); start(); };
  }

  // ---------- 作答 ----------
  let qs = [], qi = 0, correct = 0, pts = 0, combo = 0, best = 0, answered = false, usedHint = false;
  let records = [], tStart = 0, totalT = null, qT = null, qStart = 0, qLim = 0, qLeft = 0, lastTick = 0, cur = null;

  function start() {
    sfx.start();
    let pool = weakOnly ? all.filter(v => isWeak(v.id)) : all;
    if (!pool.length) pool = all;
    let list = [];
    while (list.length < N) list = list.concat(shuffle(pool));
    qs = list.slice(0, N).map(makeQ);
    qi = 0; correct = 0; pts = 0; combo = 0; best = 0; records = [];
    root.innerHTML = `
      <div class="topbar">
        <span class="pill">⏳ <span id="vTotal">00:00</span></span>
        <span class="pill">🔥 <span id="vCombo">0</span></span>
        <span class="pill">⭐ <span id="vPts">0</span></span>
        <a class="pill" href="#/home" style="color:#fff;text-decoration:none">✕ 離開</a>
      </div>
      <div class="card" id="qCard">
        <div class="progress"><div class="bar" id="vBar"></div></div>
        <div class="meta"><span id="vCount"></span><span id="vLeft"></span></div>
        <div class="tbar${limit ? '' : ' hidden'}"><div class="tfill" id="vFill"></div></div>
        <span class="qtype" id="vType"></span>
        <div class="prompt" id="vPrompt"></div>
        <div id="vBody"></div>
        <div class="hint hidden" id="vHint"></div>
        <div class="fb" id="vFb"></div>
        <div class="row">
          <button class="btn ghost" id="vHintBtn">💡 提示</button>
          <button class="btn" id="vNext" disabled>下一題 →</button>
        </div>
      </div>`;
    tStart = Date.now();
    clearInterval(totalT);
    totalT = setInterval(() => { const el = $('vTotal'); if (el) el.textContent = fmt((Date.now() - tStart) / 1000); }, 500);
    $('vHintBtn').onclick = () => { if (answered) return; usedHint = true; sfx.click(); $('vHint').classList.remove('hidden'); $('vHintBtn').disabled = true; };
    $('vNext').onclick = () => { if (!answered) return; sfx.click(); qi++; if (qi < qs.length) { show(); scrollTo(0, 0); } else finish(); };
    show(); scrollTo(0, 0);
  }

  function show() {
    cur = qs[qi]; answered = false; usedHint = false; lastTick = 0;
    replayPop($('qCard'));
    $('vBar').style.width = (qi / qs.length * 100) + '%';
    $('vCount').textContent = `第 ${qi + 1} / ${qs.length} 題`;
    $('vType').textContent = LABEL[cur.t];
    $('vPrompt').innerHTML = cur.prompt;
    const body = $('vBody'); body.innerHTML = '';
    if (cur.say) {
      const s = document.createElement('button');
      s.className = 'say'; s.textContent = '🔊'; s.style.marginBottom = '10px'; s.onclick = () => speak(cur.say);
      body.appendChild(s);
    }
    if (cur.t === 'spell') {
      body.insertAdjacentHTML('beforeend', `<div class="spell"><input id="vSp" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="輸入英文…"><button class="btn" id="vSpGo">送出</button></div>`);
      $('vSpGo').onclick = checkSpell;
      $('vSp').onkeydown = e => { if (e.key === 'Enter') checkSpell(); };
      setTimeout(() => $('vSp')?.focus({ preventScroll: true }), 100);
    } else {
      const o = document.createElement('div'); o.className = 'opts';
      cur.opts.forEach((t, k) => {
        const b = document.createElement('button');
        b.className = 'opt'; b.dataset.v = t;
        b.innerHTML = `<b>${'ABCD'[k]}</b><span></span>`; b.lastChild.textContent = t;
        b.onclick = () => answer(t === cur.ans, b, t);
        o.appendChild(b);
      });
      body.appendChild(o);
    }
    $('vHint').classList.add('hidden'); $('vHint').textContent = '💡 ' + cur.hint;
    $('vHintBtn').disabled = false;
    $('vFb').className = 'fb'; $('vFb').innerHTML = '';
    $('vNext').disabled = true; $('vNext').textContent = qi === qs.length - 1 ? '看成績 🏁' : '下一題 →';
    clearInterval(qT); $('vLeft').textContent = ''; qStart = Date.now();
    if (limit) {
      qLim = cur.t === 'spell' ? 30 : limit; qLeft = qLim; updT();
      qT = setInterval(() => {
        qLeft = Math.max(0, qLim - (Date.now() - qStart) / 1000); updT();
        const s = Math.ceil(qLeft);
        if (s <= 5 && s > 0 && s !== lastTick) { lastTick = s; sfx.tick(); }
        if (qLeft <= 0) { clearInterval(qT); answer(false, null, '', true); }
      }, 100);
    }
  }
  function updT() {
    const p = qLeft / qLim * 100, f = $('vFill'); if (!f) return;
    f.style.width = p + '%';
    f.style.background = p > 50 ? 'var(--ok)' : p > 20 ? 'var(--gold)' : 'var(--bad)';
    $('vLeft').textContent = Math.ceil(qLeft) + ' 秒';
  }
  function checkSpell() {
    if (answered) return;
    const inp = $('vSp'), val = inp.value;
    if (!val.trim()) { shake(inp); return; }
    const ok = norm(val) === norm(cur.ans);
    inp.classList.add(ok ? 'ok' : 'bad'); inp.disabled = true; $('vSpGo').disabled = true;
    answer(ok, inp, val.trim());
  }

  function answer(ok, el, given, timeout = false) {
    if (answered) return;
    answered = true; clearInterval(qT);
    const v = cur.v;
    if (cur.t !== 'spell') document.querySelectorAll('#vBody .opt').forEach(b => { b.disabled = true; if (b.dataset.v === cur.ans) b.classList.add('ok'); });
    else if (timeout) { $('vSp').disabled = true; $('vSpGo').disabled = true; $('vSp').classList.add('bad'); }
    const fb = $('vFb');
    if (ok) {
      correct++; combo++; best = Math.max(best, combo);
      let sp = limit ? Math.round(50 * qLeft / qLim) : 0;
      if (usedHint) sp = Math.round(sp / 2);
      const g = 100 + sp + (combo >= 3 ? Math.min(combo, 6) * 10 : 0);
      pts += g;
      fb.className = 'fb ok'; fb.innerHTML = `<strong>${pick(OK_WORDS)}<span class="plus">+${g}</span></strong>`;
      confettiAt(el, combo >= 3 ? 60 : 28);
      if (combo >= 3) { sfx.combo(); flash(`🔥 ${combo} 連擊！`); } else sfx.ok();
    } else {
      combo = 0;
      if (el && cur.t !== 'spell') el.classList.add('bad');
      timeout ? sfx.timeup() : sfx.bad();
      shake($('qCard'));
      if (v.id) addWeak(v.id);
      fb.className = 'fb bad'; fb.innerHTML = `<strong>${timeout ? '⏰ 時間到！' : '差一點！'} 正確答案：${esc(cur.ans)}</strong>`;
    }
    fb.insertAdjacentHTML('beforeend', `<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;margin-top:4px">
      <div><b>${esc(v.word)}</b> <span class="muted">${esc(v.pos || '')}</span> ${esc(v.zh)}${v.en ? `<br><span class="muted">${esc(v.en)}</span>` : ''}<br><span class="loc">📍 ${esc(locText(v))}</span></div>
      <button class="say" id="vFbSay">🔊</button></div>${v.sentence ? `<div class="bs" style="margin:8px 0 0">${hl(v.sentence)}</div>` : ''}`);
    $('vFbSay').onclick = () => speak(plain(v.sentence || v.word));
    records.push({ q: cur, given: timeout ? '' : given, ok, usedHint, timedOut: timeout, timeSec: (Date.now() - qStart) / 1000 });
    $('vPts').textContent = pts; $('vCombo').textContent = combo;
    $('vNext').disabled = false; $('vHintBtn').disabled = true;
  }

  // ---------- 成績 ----------
  function finish() {
    clearInterval(totalT); clearInterval(qT);
    const secs = (Date.now() - tStart) / 1000;
    const wrong = records.filter(r => !r.ok);
    root.innerHTML = '';
    const card = renderResult(root, {
      tag: '單字挑戰完成 🎉', title: '單字挑戰成績',
      score: pts, correct, total: records.length,
      stats: [['答對題數', `${correct} / ${records.length}`], ['總時間', fmt(secs)], ['最高連擊', best + ' 🔥'],
        ['範圍／模式', `${unitIds.join('＋')}${weakOnly ? '・不熟字' : ''}／${limit ? '挑戰' : '練習'}`]],
      buttonsHtml: `<button class="btn" id="rAgain">再玩一回</button><a class="btn warm" href="#/flashcards?units=${unitIds.join(',')}&weak=1">去複習還不熟的字</a><a class="btn ghost" href="#/home">回首頁</a>`,
      reviewHtml: wrong.length ? '<b>錯題檢討</b>' + wrong.map(r => `<div class="ri"><div><b>${esc(r.q.v.word)} ${esc(r.q.v.zh)}</b> <span class="muted">【${LABEL[r.q.t]}】${esc(locText(r.q.v))}</span></div>
        <div class="you">你的答案：${r.timedOut ? '（時間到）' : esc(r.given)}</div><div class="ans">正確答案：${esc(r.q.ans)}</div>${r.q.v.sentence ? `<div class="bs" style="margin:6px 0 0">${hl(r.q.v.sentence)}</div>` : ''}</div>`).join('') : '',
      payload: {
        activity: 'vocab-game', units: unitIds, mode: limit ? 'challenge' : 'practice',
        score: pts, correct, total: records.length, durationSec: secs,
        items: records.map(r => ({
          id: r.q.v.id, type: 'vocab-' + r.q.t, unit: r.q.v.unit, points: [], word: r.q.v.word,
          prompt: r.q.text, given: r.given, answer: r.q.ans,
          correct: r.ok, usedHint: r.usedHint, timeSec: r.timeSec, timedOut: r.timedOut,
        })),
      },
    });
    card.querySelector('#rAgain').onclick = () => startScreen();
    scrollTo(0, 0);
  }

  startScreen();
  return () => { clearInterval(totalT); clearInterval(qT); };
}

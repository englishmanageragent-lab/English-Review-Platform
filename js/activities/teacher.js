// ============================================================
// 老師頁 #/teacher：檢查每個單元的資料、成績回傳設定
// 不需要密碼，也不放在首頁（學生看到也沒關係，只有資料統計）
// ============================================================
import { SUBMIT_URL, SUBMIT_TOKEN } from '../../config.js';
import { $, esc, speak, currentVoice, englishVoices } from '../util.js';
import { loadAll } from '../data.js';
import { validateAll } from '../validate.js';
import { submitAttempt, pendingCount, flushQueue } from '../submit.js';

export async function render(root) {
  document.body.dataset.theme = 'teacher';
  root.innerHTML = '<div class="card">讀取資料中…</div>';

  let data;
  try { data = await loadAll({ includeDrafts: true }); }
  catch (e) {
    root.innerHTML = `<div class="card"><h2>✗ 讀不到 units/index.json</h2><p class="muted">${esc(e.message)}</p>
      <p>請確認 units/index.json 存在，而且是正確的 JSON 格式（可以貼到 jsonlint.com 檢查）。</p></div>`;
    return;
  }
  const loadErrors = data.loadErrors.map(x => ({ unit: x.entry.id, file: x.entry.file, error: x.error }));
  const res = validateAll(data.index, data.files, loadErrors);

  const issuesFor = id => [
    ...res.errors.filter(x => x.unit === id).map(x => `<li class="e">✗ ${esc(x.msg)}</li>`),
    ...res.warnings.filter(x => x.unit === id).map(x => `<li class="w">⚠️ ${esc(x.msg)}</li>`),
  ].join('');
  const nE = id => res.errors.filter(x => x.unit === id).length;
  const nW = id => res.warnings.filter(x => x.unit === id).length;

  const tokenDefault = SUBMIT_TOKEN === 'CHANGE-ME-123';
  root.innerHTML = `
    <div class="pagehead"><a class="backlink" href="#/home">← 回首頁</a><h1>🧑‍🏫 老師頁</h1><p>上傳新單元後，打開這頁確認資料檢查全部通過</p></div>

    <div class="card">
      <h2>資料檢查</h2>
      ${res.ok ? `<p class="okline">✓ 全部通過${res.warnings.length ? `（另有 ${res.warnings.length} 項提醒，不影響使用）` : ''}</p>`
        : `<p class="err" style="font-weight:700">✗ 有 ${res.errors.length} 個錯誤要修正，學生做練習時可能會出問題</p>`}
      <table class="t">
        <tr><th>單元</th><th>內容</th><th style="white-space:nowrap">檢查</th></tr>
        ${data.index.units.map(e => {
          const s = res.stats[e.id];
          return `<tr><td><b>${esc(e.id)}</b> <span class="badge ${e.published ? 'pub' : 'draft'}">${e.published ? '已發布' : '未發布'}</span><br><span class="muted" style="font-size:.82rem">${esc(e.title || '')}</span></td>
            <td style="font-size:.85rem">${s ? `文法點 ${s.grammarPoints}<br>文法題 ${s.grammarQuestions}<br>單字 ${s.vocabulary}<br>課文 ${s.paragraphs} 段・${s.blanks} 格` : '讀不到檔案'}</td>
            <td style="white-space:nowrap">${nE(e.id) ? `<span class="err">✗ ${nE(e.id)}</span>` : '<span class="okline">✓</span>'}${nW(e.id) ? `<br><span style="color:#8a6100">⚠️ ${nW(e.id)}</span>` : ''}</td></tr>`;
        }).join('')}
      </table>
      <p class="muted" style="font-size:.85rem">✗ 錯誤：一定要修。⚠️ 提醒：不影響使用，但可能是打錯字或漏東西。</p>
    </div>

    ${issuesFor('index') ? `<div class="card"><h2>units/index.json</h2><ul class="issues">${issuesFor('index')}</ul></div>` : ''}
    ${data.index.units.map(e => issuesFor(e.id) ? `
      <div class="card"><h2>${esc(e.id)} 的問題</h2><ul class="issues">${issuesFor(e.id)}</ul></div>` : '').join('')}

    <div class="card">
      <h2>成績回傳設定</h2>
      <ul class="issues" style="padding-left:18px">
        <li class="${SUBMIT_URL ? '' : 'w'}">${SUBMIT_URL ? '✓ 已設定 SUBMIT_URL' : '⚠️ config.js 的 SUBMIT_URL 是空的：目前不會回傳成績（學生只能截圖）'}</li>
        <li class="${tokenDefault ? 'w' : ''}">${tokenDefault ? '⚠️ SUBMIT_TOKEN 還是預設的 CHANGE-ME-123，建議改成自己的一串字（Code.gs 也要一起改）' : '✓ 已設定 SUBMIT_TOKEN'}</li>
        <li>這台裝置還有 <b id="tPending">${pendingCount()}</b> 筆成績等待重送</li>
      </ul>
      <div class="row">
        <button class="btn" id="tTest"${SUBMIT_URL ? '' : ' disabled'}>送一筆測試資料</button>
        <button class="btn ghost" id="tFlush"${SUBMIT_URL ? '' : ' disabled'}>立即重送暫存成績</button>
      </div>
      <p class="muted" id="tMsg" style="font-size:.9rem">按「送一筆測試資料」後，到 Google 試算表的 Attempts 工作表看有沒有多一列「老師測試」。沒有的話，通常是網址或 TOKEN 不一致、或部署時存取權沒選「所有人」。</p>
    </div>

    <div class="card">
      <h2>發音診斷（這台裝置）</h2>
      <div id="tVoice" style="font-size:.9rem"></div>
      <div class="row"><button class="btn ghost" id="tVoiceTest">🔊 試聽目前的聲音</button></div>
    </div>`;

  // 發音診斷：列出這個瀏覽器有哪些英文聲音、網站選了哪一個
  const drawVoice = () => {
    let all = [];
    try { all = speechSynthesis.getVoices(); } catch (e) { /* 不支援 */ }
    const cur = currentVoice();
    const en = englishVoices();
    $('tVoice').innerHTML = `
      <p style="margin:0 0 4px">網站選用：<b>${cur ? esc(cur.name) + '（' + esc(cur.lang) + '）' : '瀏覽器預設英文聲音（和舊版網頁一樣）'}</b></p>
      <p class="muted" style="margin:0 0 4px">瀏覽器：${esc(navigator.userAgent)}</p>
      <p class="muted" style="margin:0 0 4px">全部聲音 ${all.length} 個，可用的英文聲音 ${en.length} 個：</p>
      <p class="muted" style="margin:0">${en.map(v => esc(v.name)).join('、') || '（無）'}</p>`;
  };
  drawVoice();
  try { speechSynthesis.addEventListener('voiceschanged', drawVoice); } catch (e) { /* 不支援 */ }
  $('tVoiceTest').onclick = () => speak('Hello! particularly, organization, interesting.');

  const test = $('tTest');
  if (test) test.onclick = async () => {
    test.disabled = true; $('tMsg').textContent = '傳送中…';
    const st = await submitAttempt({
      student: { class: 'TEST', seat: '0', name: '老師測試' }, activity: 'teacher-test', units: [], mode: 'practice',
      score: 0, correct: 1, total: 1, durationSec: 0,
      items: [{ id: 'TEST-1', type: 'test', prompt: '測試題', given: 'A', answer: 'A', correct: true }],
    });
    $('tMsg').textContent = st === 'sent' ? '✅ 已送出（網站看不到試算表的回應，請到試算表確認有沒有新的一列）' : '⚠️ 送不出去（可能沒有網路），已暫存，之後會自動重送';
    $('tPending').textContent = pendingCount();
    test.disabled = false;
  };
  const fl = $('tFlush');
  if (fl) fl.onclick = async () => { await flushQueue(); $('tPending').textContent = pendingCount(); };
}

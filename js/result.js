// ============================================================
// 共用成績頁：星等、分數、統計、各項答對率、錯題檢討、送出狀態
// 每種練習都用這個，畫面一致，方便截圖給老師
// ============================================================
import { esc, nowText } from './util.js';
import { sfx } from './sound.js';
import { celebrate } from './confetti.js';
import { getStudent, studentLabel } from './student.js';
import { submitAttempt, showSubmitStatus } from './submit.js';

/** 依答對率給星星：90% 三顆、70% 兩顆、50% 一顆 */
export const starsFor = pct => pct >= 0.9 ? 3 : pct >= 0.7 ? 2 : pct >= 0.5 ? 1 : 0;

/**
 * 產生成績卡 HTML 並啟動動畫、送出成績。
 * opt = {
 *   tag, title, score, correct, total, stats:[[標題,值]], sections: '<html>',
 *   reviewHtml, buttonsHtml, message, payload: 要送給老師的資料（null 表示不送）
 * }
 * 回傳插入後的根元素
 */
export function renderResult(container, opt) {
  const pct = opt.total ? opt.correct / opt.total : 0;
  const st = starsFor(pct);
  const s = getStudent();
  const card = document.createElement('div');
  card.className = 'card result';
  card.innerHTML = `
    <span class="tag">${esc(opt.tag || '完成 🎉')}</span>
    <h2 style="margin:4px 0 0">${esc(opt.title || '你的成績')}</h2>
    <div class="who">${esc(studentLabel(s))}</div>
    <div class="stars"><i>★</i><i>★</i><i>★</i></div>
    <p class="score"><span class="num">0</span> ${esc(opt.unitLabel || '分')}</p>
    <p class="muted" style="margin:4px 0 0">${esc(opt.message || defaultMessage(pct))}</p>
    <div class="submit-status hidden"></div>
    <div class="stats">${(opt.stats || []).map(([k, v]) => `<div class="stat"><div>${esc(k)}</div><b>${esc(v)}</b></div>`).join('')}</div>
    ${opt.sections || ''}
    <p class="muted" style="font-size:.88rem">完成時間：${nowText()}</p>
    <div class="row">${opt.buttonsHtml || ''}</div>
    <div class="review">${opt.reviewHtml || ''}</div>`;
  container.appendChild(card);

  // 星星一顆一顆亮
  [...card.querySelectorAll('.stars i')].forEach((el, k) => setTimeout(() => { if (k < st) { el.classList.add('on'); sfx.star(k); } }, 500 + k * 350));
  // 分數跑上去
  const numEl = card.querySelector('.num');
  const target = opt.score || 0;
  let n = 0;
  if (target > 0) {
    const iv = setInterval(() => { n = Math.min(target, n + Math.max(1, Math.ceil(target / 40))); numEl.textContent = n; if (n >= target) clearInterval(iv); }, 30);
  }
  sfx.win();
  if (pct >= 0.7) celebrate();

  // 送出成績給老師
  if (opt.payload) {
    const el = card.querySelector('.submit-status');
    el.classList.remove('hidden');
    showSubmitStatus(el, submitAttempt(opt.payload));
  }
  return card;
}

function defaultMessage(pct) {
  return pct === 1 ? '全部答對，太厲害了！' : pct >= 0.8 ? '表現很好！看一下錯題就更完美了。'
    : pct >= 0.6 ? '有基礎了，建議再練一次錯的題目。' : '再複習一下課本，然後重新挑戰！';
}

/** 錯題檢討的一列 */
export function reviewItem({ q, you, ans, ex }) {
  return `<div class="ri">${q ? `<div class="q">${q}</div>` : ''}<div class="you">你的答案：${esc(you)}</div><div class="ans">正確答案：${esc(ans)}</div>${ex ? `<div class="ex">${ex}</div>` : ''}</div>`;
}

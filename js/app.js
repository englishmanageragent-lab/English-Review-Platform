// ============================================================
// 網站主程式：讀設定、切換頁面、頁首按鈕
// ============================================================
import { SITE_TITLE } from '../config.js';
import { $, esc } from './util.js';
import { parseHash, go } from './router.js';
import { loadAll, resolveSelection, rememberSelection } from './data.js';
import { hasStudent, getStudent, studentLabel, renderStudentForm } from './student.js';
import { flushQueue } from './submit.js';
import { isMuted, toggleMute, ac } from './sound.js';

import * as home from './activities/home.js';
import * as grammar from './activities/grammar.js';
import * as flashcards from './activities/flashcards.js';
import * as cloze from './activities/cloze.js';
import * as vocabGame from './activities/vocab-game.js';
import * as teacher from './activities/teacher.js';

// 頁面對照表：網址 → 模組
const ROUTES = { home, grammar, flashcards, cloze, 'vocab-game': vocabGame, teacher };

const root = $('app');
let cleanup = null; // 離開頁面時要做的事（例如單字卡送出紀錄）

document.title = SITE_TITLE;
$('siteTitle').textContent = SITE_TITLE;

// 頁首：音效開關
const muteBtn = $('muteBtn');
muteBtn.textContent = isMuted() ? '🔇' : '🔊';
muteBtn.onclick = () => { muteBtn.textContent = toggleMute() ? '🔇' : '🔊'; };

// 頁首：學生資料
function updateStudentBtn() {
  const s = getStudent();
  $('studentBtn').textContent = s ? '👤 ' + studentLabel(s) : '';
}
$('studentBtn').onclick = () => go('student', { next: location.hash.slice(1) || '/home' });

// 手機瀏覽器要在第一次點擊後才能播放聲音
addEventListener('pointerdown', () => ac(), { once: true });

async function render() {
  if (cleanup) { try { cleanup(); } catch (e) { console.error(e); } cleanup = null; }
  const { path, params } = parseHash();
  updateStudentBtn();
  scrollTo(0, 0);

  // 修改學生資料頁
  if (path === 'student') {
    renderStudentForm(root, () => { updateStudentBtn(); location.hash = params.get('next') || '#/home'; });
    return;
  }
  const mod = ROUTES[path];
  if (!mod) { go('home'); return; }

  // 第一次使用必須先填學生資料（老師頁除外）
  if (path !== 'teacher' && !hasStudent()) {
    renderStudentForm(root, () => { updateStudentBtn(); render(); });
    return;
  }

  try {
    if (path === 'teacher') { cleanup = await mod.render(root, { params }) || null; return; }
    const data = await loadAll();
    if (!data.published.length) {
      root.innerHTML = '<div class="card"><h2>目前沒有已發布的單元</h2><p class="muted">請老師在 units/index.json 把單元的 published 設為 true。</p></div>';
      return;
    }
    const unitIds = resolveSelection(data.published, params.get('units'));
    rememberSelection(unitIds);
    const units = data.published.filter(u => unitIds.includes(u.id));
    cleanup = await mod.render(root, { params, data, units, unitIds }) || null;
  } catch (err) {
    console.error(err);
    root.innerHTML = `<div class="card"><h2>😵 載入失敗</h2><p class="muted">${esc(err.message || err)}</p><div class="row"><a class="btn" href="#/home">回首頁</a></div></div>`;
  }
}

addEventListener('hashchange', render);
// 關掉分頁前，讓目前頁面有機會保存紀錄
addEventListener('pagehide', () => { if (cleanup) { try { cleanup({ unloading: true }); } catch (e) { /* 忽略 */ } cleanup = null; } });

render();
flushQueue(); // 重送上次沒送出去的成績

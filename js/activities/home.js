// ============================================================
// 首頁：勾選單元 + 四種練習入口
// ============================================================
import { esc, $ } from '../util.js';
import { sfx } from '../sound.js';
import { unitTitle, rememberSelection } from '../data.js';
import { mountVoicePicker } from '../voice-picker.js';

const ACTS = [
  { path: 'flashcards', ic: '🃏', name: '單字複習', desc: '單字卡：翻牌、發音、課文原句' },
  { path: 'vocab-game', ic: '🎮', name: '單字練習', desc: '20 題混合題型挑戰' },
  { path: 'cloze', ic: '📝', name: '課文練習', desc: '課文填空，馬上看解析' },
  { path: 'grammar', ic: '⚡', name: '文法練習', desc: '分關挑戰，限時加分、連擊' },
];

export function render(root, { data, unitIds }) {
  document.body.dataset.theme = 'home';
  let sel = new Set(unitIds);

  root.innerHTML = `
    <div class="pagehead"><h1>今天要複習哪幾課？</h1><p>可以勾選一課，也可以多課一起複習</p></div>
    <div class="card">
      <div class="units" id="unitList"></div>
      <p class="err" id="unitErr"></p>
    </div>
    <div class="card" id="lessonBox" style="margin-bottom:12px;display:none"></div>
    <div class="acts" id="acts"></div>
    <div class="card" style="margin-top:12px" id="voiceBox"></div>`;
  mountVoicePicker($('voiceBox'));

  const list = $('unitList');
  data.published.forEach(u => {
    const lab = document.createElement('label');
    lab.className = 'unit-opt';
    lab.innerHTML = `<input type="checkbox" value="${esc(u.id)}"><div><b>${esc(unitTitle(u))}</b>
      <small>文法 ${u.grammarQuestions.length} 題・單字 ${u.vocabulary.length} 個${u.pages ? '・' + esc(u.pages) : ''}</small></div>`;
    const cb = lab.querySelector('input');
    cb.checked = sel.has(u.id);
    lab.classList.toggle('on', cb.checked);
    cb.onchange = () => {
      sfx.click();
      cb.checked ? sel.add(u.id) : sel.delete(u.id);
      lab.classList.toggle('on', cb.checked);
      update();
    };
    list.appendChild(lab);
  });

  // 課文講解：index.json 單元有 lesson 欄位時，顯示互動課文連結
  const withLesson = data.published.filter(u => u._entry && u._entry.lesson);
  if (withLesson.length) {
    const box = $('lessonBox');
    box.style.display = '';
    box.innerHTML = `<b style="font-size:1.05rem">📖 課文講解（互動課文）</b>
      <p style="margin:4px 0 10px;color:var(--muted);font-size:.85rem">點單字看解釋、逐段翻譯、文法標示，還有單字、片語、文法、課文練習</p>
      <div style="display:flex;flex-wrap:wrap;gap:8px">${withLesson.map(u =>
        `<a class="btn ghost small" href="${esc(u._entry.lesson)}">${esc(u.id)}｜${esc(u.title || '')}</a>`).join('')}</div>`;
  }

  function update() {
    // 依單元原本的順序排
    const ids = data.published.map(u => u.id).filter(id => sel.has(id));
    $('unitErr').textContent = ids.length ? '' : '請至少勾選一課';
    if (ids.length) rememberSelection(ids);
    $('acts').innerHTML = ACTS.map(a => `
      <a class="act${ids.length ? '' : ' disabled'}" href="#/${a.path}?units=${ids.join(',')}">
        <div class="ic">${a.ic}</div><b>${a.name}</b><span>${a.desc}</span></a>`).join('');
  }
  update();
}

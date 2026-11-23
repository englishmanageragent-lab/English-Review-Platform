// ============================================================
// 首頁：勾選單元 + 四種練習入口
// ============================================================
import { esc, $ } from '../util.js';
import { sfx } from '../sound.js';
import { unitTitle, rememberSelection } from '../data.js';
import { mountVoicePicker } from '../voice-picker.js';

const ACTS = [
  { path: 'grammar', ic: '⚡', name: '文法挑戰', desc: '分關挑戰，限時加分、連擊' },
  { path: 'flashcards', ic: '🃏', name: '單字卡', desc: '翻牌、發音、課文原句' },
  { path: 'cloze', ic: '📝', name: '課文填空', desc: '填回課文，馬上看解析' },
  { path: 'vocab-game', ic: '🎮', name: '單字挑戰', desc: '20 題混合題型' },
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

// ============================================================
// 學生資料（班級、座號、姓名）：只存在這台裝置的瀏覽器裡
// ============================================================
import { load, save, esc, $ } from './util.js';
import { sfx } from './sound.js';

const KEY = 'er.student';

export const getStudent = () => load(KEY, null);
export const hasStudent = () => { const s = getStudent(); return !!(s && s.class && s.seat && s.name); };
export const studentLabel = s => s ? `${s.class} 班 ${s.seat} 號 ${s.name}` : '';

/**
 * 顯示「填寫學生資料」畫面。
 * onDone：填好後要做的事（通常是回到原本要去的頁面）
 */
export function renderStudentForm(root, onDone) {
  const s = getStudent() || { class: '', seat: '', name: '' };
  document.body.dataset.theme = 'home';
  root.innerHTML = `
    <div class="card">
      <span class="tag">👋 學生資料</span>
      <h1>${s.name ? '修改學生資料' : '第一次使用，請先填資料'}</h1>
      <p class="muted" style="margin:0 0 6px">成績會連同這些資料一起送給老師。資料只存在這台裝置上，之後可以按右上角修改。</p>
      <form id="stuForm" autocomplete="off">
        <label class="field" for="sClass">班級</label>
        <input class="in" type="text" id="sClass" inputmode="numeric" maxlength="10" placeholder="例如：201" value="${esc(s.class)}">
        <label class="field" for="sSeat">座號</label>
        <input class="in" type="text" id="sSeat" inputmode="numeric" maxlength="4" placeholder="例如：15" value="${esc(s.seat)}">
        <label class="field" for="sName">姓名</label>
        <input class="in" type="text" id="sName" maxlength="20" placeholder="例如：王小明" value="${esc(s.name)}">
        <p class="err" id="sErr"></p>
        <div class="row"><button class="btn" type="submit">儲存，開始複習</button></div>
      </form>
    </div>`;
  $('stuForm').onsubmit = e => {
    e.preventDefault();
    const v = { class: $('sClass').value.trim(), seat: $('sSeat').value.trim().replace(/^0+(?=\d)/, ''), name: $('sName').value.trim() };
    if (!v.class || !v.seat || !v.name) { $('sErr').textContent = '班級、座號、姓名都要填喔！'; return; }
    save(KEY, v); sfx.click();
    onDone(v);
  };
}

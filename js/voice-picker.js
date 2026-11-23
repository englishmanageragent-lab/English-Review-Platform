// ============================================================
// 「發音聲音」選單：讓學生挑這台裝置上好聽的英文聲音（會記住）
// 第一個選項是推薦的：有 Aaron 就是 Aaron，沒有就是「瀏覽器預設英文聲音」
// ============================================================
import { esc, englishVoices, currentVoice, setVoice, speak, findAaron, DEFAULT_VOICE } from './util.js';

/** 在 container 裡放一個選單＋試聽按鈕 */
export function mountVoicePicker(container) {
  const draw = () => {
    const aaron = findAaron();
    const others = englishVoices().filter(v => v !== aaron);
    const cur = currentVoice();
    const opts = [];
    if (aaron) opts.push({ value: aaron.name, label: `Aaron（美式男聲）★推薦`, on: cur === aaron });
    opts.push({ value: DEFAULT_VOICE, label: `瀏覽器預設英文聲音${aaron ? '' : ' ★推薦'}`, on: !cur });
    others.forEach(v => opts.push({ value: v.name, label: `${v.name}（${v.lang}）`, on: cur === v }));
    container.innerHTML = `
      <div class="voice-row">
        <label for="voiceSel">🗣️ 發音聲音</label>
        <select id="voiceSel">${opts.map(o => `<option value="${esc(o.value)}"${o.on ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select>
        <button class="say" id="voiceTest" title="試聽" type="button">🔊</button>
      </div>`;
    container.querySelector('#voiceSel').onchange = e => { setVoice(e.target.value); speak('Hello! This is how I read the words.'); };
    container.querySelector('#voiceTest').onclick = () => speak('interesting, particularly, organization');
  };
  draw();
  // 聲音清單有時晚一點才載入，載入後重畫一次
  try { speechSynthesis.addEventListener('voiceschanged', draw, { once: true }); } catch (e) { /* 不支援 */ }
}

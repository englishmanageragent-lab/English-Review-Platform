// ============================================================
// 「發音聲音」選單：讓學生挑這台裝置上好聽的英文聲音（會記住）
// ============================================================
import { esc, englishVoices, currentVoice, setVoice, speak } from './util.js';

/** 在 container 裡放一個選單＋試聽按鈕 */
export function mountVoicePicker(container) {
  const draw = () => {
    const list = englishVoices();
    if (!list.length) { container.innerHTML = '<span class="muted" style="font-size:.88rem">這個瀏覽器沒有英文語音，發音功能可能無法使用。</span>'; return; }
    const cur = currentVoice();
    container.innerHTML = `
      <div class="voice-row">
        <label for="voiceSel">🗣️ 發音聲音</label>
        <select id="voiceSel">${list.map((v, k) => `<option value="${esc(v.name)}"${v === cur ? ' selected' : ''}>${esc(v.name)}（${esc(v.lang)}）${k === 0 ? ' ★推薦' : ''}</option>`).join('')}</select>
        <button class="say" id="voiceTest" title="試聽" type="button">🔊</button>
      </div>`;
    container.querySelector('#voiceSel').onchange = e => { setVoice(e.target.value); speak('Hello! This is how I read the words.'); };
    container.querySelector('#voiceTest').onclick = () => speak('interesting, particularly, organization');
  };
  draw();
  // 聲音清單有時晚一點才載入，載入後重畫一次
  try { speechSynthesis.addEventListener('voiceschanged', draw, { once: true }); } catch (e) { /* 不支援 */ }
}

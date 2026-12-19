// ============================================================
// 共用小工具
// ============================================================

/** 依 id 取元素 */
export const $ = id => document.getElementById(id);

/** HTML 跳脫，避免資料裡的 < > 破壞畫面 */
export const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** 比對答案用：轉小寫、統一引號與空白 */
export const norm = t => String(t ?? '').toLowerCase().replace(/[’‘`]/g, "'").replace(/[…]/g, '...').replace(/\s+/g, ' ').trim();

/** 洗牌（不改原陣列） */
export function shuffle(a) {
  a = a.slice();
  for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; }
  return a;
}

/** 秒數 → mm:ss */
export const fmt = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(Math.floor(s % 60)).padStart(2, '0');

/** 隨機挑一個 */
export const pick = a => a[Math.floor(Math.random() * a.length)];

export const OK_WORDS = ['答對了！', '很好！', '正確！', '沒錯！', '太棒了！'];
export const BAD_WORDS = ['再想想看。', '差一點！', '不太對喔。', '小心陷阱！'];

/** 例句 [form] → 螢光標示 */
export const hl = s => esc(s).replace(/\[(.+?)\]/g, '<mark>$1</mark>');
/** 例句 [form] → 底線空格 */
export const blankHtml = s => esc(s).replace(/\[(.+?)\]/g, '<b>________</b>');
/** 例句 [form] → 純文字空格（回傳給老師用） */
export const blankText = s => String(s).replace(/\[(.+?)\]/g, '____');
/** 例句去掉標記（發音用） */
export const plain = s => String(s).replace(/[\[\]]/g, '').replace(/\.\.\.|…/g, ' ');

/** 用瀏覽器內建語音唸英文 */
// ---------- 發音 ----------
// 重要：一定要「指定」英文聲音。只寫 lang='en-US' 的話，有些瀏覽器會用系統預設的
// 中文聲音（例如「美佳」）唸英文，重音全錯。
// 優先順序：自然的英文男聲 → 其他好聽的英文聲音；排除 Bubbles、Zarvox 這類搞笑聲音。
const PREFERRED = [
  'Aaron', 'Microsoft Guy', 'Microsoft Andrew', 'Microsoft Christopher', 'Microsoft Eric', 'Microsoft Brian',
  'Google UK English Male', 'Microsoft David', 'Alex', 'Evan', 'Nathan', 'Tom', 'Daniel', 'Arthur',
  'Google US English', 'Samantha', 'Microsoft Aria', 'Microsoft Jenny', 'Microsoft Ava', 'Microsoft Zira', 'Nicky', 'Ava', 'Allison', 'Susan',
];
const NOVELTY = /^(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Wobble|Good News|Jester|Junior|Organ|Superstar|Trinoids|Whisper|Zarvox|Fred|Ralph|Kathy|Grandma|Grandpa|Eddy|Flo|Reed|Rocko|Sandy|Shelley)\b/i;
const VOICE_KEY = 'er.voice';

/** 這台裝置可用的英文聲音（已排序：推薦的在前面） */
export function englishVoices() {
  let vs = [];
  try { vs = speechSynthesis.getVoices().filter(v => /^en[-_]/i.test(v.lang) && !NOVELTY.test(v.name)); } catch (e) { return []; }
  const rank = v => { const i = PREFERRED.findIndex(p => v.name.startsWith(p)); return i < 0 ? 100 + (/^en[-_]US/i.test(v.lang) ? 0 : 1) : i; };
  return vs.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}

/** 「瀏覽器預設英文聲音」的代號：不指定聲音，只告訴瀏覽器用美式英文（和舊版網頁一樣） */
export const DEFAULT_VOICE = '__default__';

/** 這台裝置有沒有 Aaron（老師最喜歡的美式男聲） */
export const findAaron = () => englishVoices().find(v => /^Aaron\b/.test(v.name)) || null;

/**
 * 目前要用的聲音（回傳 null 代表用瀏覽器預設英文聲音）：
 * 學生自己選的 → 有 Aaron 就用 Aaron → 瀏覽器預設英文聲音
 * 注意：沒有 Aaron 時「不要」自己挑別的聲音，因為大部分瀏覽器的預設英文聲音最自然；
 * 只有在瀏覽器預設是中文聲音（例如 Claude App 內建瀏覽器）時，Aaron 一定在清單裡，會被選到。
 */
export function currentVoice() {
  const saved = load(VOICE_KEY, '');
  if (saved === DEFAULT_VOICE) return null;
  return englishVoices().find(v => v.name === saved) || findAaron();
}
export const setVoice = name => save(VOICE_KEY, name);

// 有些瀏覽器的聲音清單是慢慢載入的，先觸發一次
try { speechSynthesis.getVoices(); } catch (e) { /* 不支援 */ }

/** 等聲音清單載入（Chrome、iPhone 剛開網頁時清單可能是空的，最多等 1.5 秒） */
function voicesReady() {
  if (speechSynthesis.getVoices().length) return Promise.resolve();
  return new Promise(res => {
    const done = () => { speechSynthesis.removeEventListener?.('voiceschanged', done); res(); };
    speechSynthesis.addEventListener?.('voiceschanged', done);
    setTimeout(done, 1500);
  });
}

/** 用瀏覽器內建語音唸英文 */
export function speak(t) {
  try {
    const say = () => {
      const u = new SpeechSynthesisUtterance(String(t).replace(/…/g, ' '));
      const v = currentVoice();
      if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-US';
      u.rate = 0.85; // 和舊版網頁相同的語速
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    };
    // 清單已載入就馬上唸（手機上要在點擊當下唸，才不會被擋）
    if (speechSynthesis.getVoices().length) say(); else voicesReady().then(say);
  } catch (e) { /* 不支援就算了 */ }
}

/** 產生一次作答的唯一編號 */
export function uuid() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
  });
}

/** 安全讀寫 localStorage（無痕模式可能會失敗） */
export function load(key, fallback) {
  try { const v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
}
export function save(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* 忽略 */ }
}

/** 單字在課文的位置文字，例如「U3 第 2 段・第 11 行（p.56）」 */
export function locText(v) {
  const l = v.location || {};
  return `${v.unit} 第 ${l.paragraph ?? '?'} 段${l.line ? `・第 ${l.line} 行` : ''}（p.${l.page ?? '?'}）`;
}

/** 完成時間文字 */
export function nowText() {
  const d = new Date();
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** 重新播放元素的進場動畫 */
export function replayPop(el) { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; }

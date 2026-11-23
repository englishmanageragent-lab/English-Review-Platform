// ============================================================
// 成績回傳：送到 Google Apps Script（config.js 的 SUBMIT_URL）
// 送不出去時先存在這台裝置，下次打開網站自動重送
// ============================================================
import { SUBMIT_URL, SUBMIT_TOKEN } from '../config.js';
import { load, save, uuid } from './util.js';
import { getStudent } from './student.js';

const QUEUE_KEY = 'er.queue';

export const submitEnabled = () => !!SUBMIT_URL;
export const pendingCount = () => load(QUEUE_KEY, []).length;

/**
 * 組出完整的送出資料（格式與 apps-script/Code.gs 相容）
 * data：{ activity, units, mode, score, correct, total, durationSec, items }
 */
export function buildPayload(data) {
  const s = data.student || getStudent() || {};
  return {
    token: SUBMIT_TOKEN,
    attemptId: uuid(),
    student: { class: s.class || '', seat: s.seat || '', name: s.name || '' },
    activity: data.activity,
    units: data.units || [],
    mode: data.mode || '',
    score: data.score ?? 0,
    correct: data.correct ?? 0,
    total: data.total ?? 0,
    durationSec: Math.round(data.durationSec ?? 0),
    userAgent: navigator.userAgent,
    items: (data.items || []).map(it => ({
      id: it.id || '', type: it.type || '', unit: it.unit || '', points: it.points || [], word: it.word || '',
      prompt: it.prompt || '', given: it.given ?? '', answer: it.answer ?? '',
      correct: !!it.correct, usedHint: !!it.usedHint,
      timeSec: it.timeSec == null ? '' : Math.round(it.timeSec * 10) / 10, timedOut: !!it.timedOut,
    })),
  };
}

/**
 * 真正送出一筆。
 * 用 text/plain + no-cors：瀏覽器不會先發「預檢請求」，Apps Script 才收得到。
 * no-cors 看不到回應內容，所以「沒有網路錯誤」就當作成功。
 */
async function post(payload) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    await fetch(SUBMIT_URL, {
      method: 'POST', mode: 'no-cors', keepalive: JSON.stringify(payload).length < 60000,
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload), signal: ctrl.signal,
    });
  } finally { clearTimeout(timer); }
}

function enqueue(payload) {
  const q = load(QUEUE_KEY, []);
  if (!q.some(p => p.attemptId === payload.attemptId)) q.push(payload);
  save(QUEUE_KEY, q.slice(-50)); // 最多暫存 50 筆，避免塞爆
}

/**
 * 送出一次作答。回傳 'sent'（已送出）、'queued'（稍後重送）或 'off'（未設定網址）
 */
export async function submitAttempt(data) {
  const payload = buildPayload(data);
  if (!SUBMIT_URL) { console.info('[成績] SUBMIT_URL 未設定，不回傳：', payload); return 'off'; }
  try { await post(payload); return 'sent'; }
  catch (e) { enqueue(payload); return 'queued'; }
}

/** 關閉頁面前來不及送的，先放進暫存，下次再送 */
export function submitLater(data) {
  if (!SUBMIT_URL) return;
  enqueue(buildPayload(data));
}

/** 重送暫存的成績（網站開啟時、恢復網路時呼叫） */
let flushing = false;
export async function flushQueue() {
  if (!SUBMIT_URL || flushing) return;
  flushing = true;
  try {
    for (const p of load(QUEUE_KEY, [])) {
      try {
        await post(p);
        save(QUEUE_KEY, load(QUEUE_KEY, []).filter(x => x.attemptId !== p.attemptId));
      } catch (e) { break; } // 還是沒網路，下次再試
    }
  } finally { flushing = false; }
}

/** 在成績頁顯示送出狀態 */
export function showSubmitStatus(el, promise) {
  el.className = 'submit-status wait';
  el.textContent = '⏳ 正在把成績送給老師…';
  promise.then(st => {
    if (st === 'sent') { el.className = 'submit-status ok'; el.textContent = '✅ 已送出給老師'; }
    else if (st === 'queued') { el.className = 'submit-status wait'; el.textContent = '⚠️ 目前送不出去，稍後會自動重送（請截圖成績頁備用）'; }
    else { el.className = 'submit-status off'; el.textContent = 'ℹ️ 網站尚未設定成績回傳，請截圖成績頁交給老師'; }
  });
}

addEventListener('online', () => flushQueue());

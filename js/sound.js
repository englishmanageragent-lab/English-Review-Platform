// ============================================================
// 音效：用 Web Audio API 即時合成（不需要任何音檔）
// 音色與舊版 reference/*.html 相同
// ============================================================
import { load, save } from './util.js';

let AC = null;
let muted = load('er.muted', false);

/** 取得（必要時建立）音效引擎；手機需要在使用者點擊後才能發聲 */
export function ac() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* 不支援 */ } }
  if (AC && AC.state === 'suspended') AC.resume();
  return AC;
}

/** 播放一個音：頻率 f、長度 d 秒、波形 type、音量 vol、延遲 delay 秒 */
export function tone(f, d, type = 'sine', vol = 0.18, delay = 0) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.value = f;
  const t = c.currentTime + delay;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(g).connect(c.destination);
  o.start(t); o.stop(t + d + 0.05);
}

export const sfx = {
  click() { tone(600, 0.06, 'triangle', 0.12); },
  flip() { tone(420, 0.08, 'triangle', 0.1); tone(640, 0.08, 'triangle', 0.1, 0.06); },
  ok() { tone(659, 0.12, 'triangle'); tone(880, 0.12, 'triangle', 0.18, 0.1); tone(1175, 0.25, 'triangle', 0.18, 0.2); },
  combo() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.15, 'square', 0.08, i * 0.07)); },
  bad() { tone(220, 0.18, 'sawtooth', 0.12); tone(165, 0.3, 'sawtooth', 0.12, 0.15); },
  tick() { tone(1000, 0.04, 'square', 0.06); },
  timeup() { tone(300, 0.15, 'square', 0.12); tone(200, 0.35, 'square', 0.12, 0.15); },
  win() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.16, i * 0.13)); },
  start() { [392, 523, 659].forEach((f, i) => tone(f, 0.15, 'triangle', 0.14, i * 0.09)); },
  star(k) { tone(880 + k * 220, 0.15, 'triangle', 0.15); },
};

export const isMuted = () => muted;
export function toggleMute() { muted = !muted; save('er.muted', muted); if (!muted) sfx.click(); return muted; }

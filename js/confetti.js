// ============================================================
// 彩帶（canvas 動畫）、連擊大字、搖晃效果
// ============================================================

const cv = document.getElementById('fx');
const cx = cv.getContext('2d');
let parts = [], raf = null;

function resize() { cv.width = innerWidth; cv.height = innerHeight; }
addEventListener('resize', resize); resize();

/** 依主題換彩帶顏色 */
function colors() {
  const t = document.body.dataset.theme;
  if (t === 'vocab') return ['#0f8b8d', '#ec9a29', '#f5b301', '#18a058', '#4fc3f7', '#ff6b9a'];
  return ['#7b6cf6', '#4fc3f7', '#f5b301', '#18a058', '#ff6b9a'];
}

/** 從 (x, y) 噴出 n 片彩帶；不給座標就從畫面上方中央 */
export function confetti(n, x, y) {
  const cols = colors();
  for (let k = 0; k < n; k++) {
    const a = Math.random() * Math.PI * 2, v = 4 + Math.random() * 7;
    parts.push({ x: x ?? cv.width / 2, y: y ?? cv.height / 3, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 4,
      r: 4 + Math.random() * 5, c: cols[k % cols.length], life: 70 + Math.random() * 40, rot: Math.random() * 6 });
  }
  if (!raf) loop();
}

function loop() {
  cx.clearRect(0, 0, cv.width, cv.height);
  parts = parts.filter(p => p.life > 0);
  parts.forEach(p => {
    p.vy += 0.25; p.x += p.vx; p.y += p.vy; p.vx *= 0.99; p.life--; p.rot += 0.2;
    cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.globalAlpha = Math.min(1, p.life / 30);
    cx.fillStyle = p.c; cx.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * 0.6); cx.restore();
  });
  if (parts.length) raf = requestAnimationFrame(loop);
  else { raf = null; cx.clearRect(0, 0, cv.width, cv.height); }
}

/** 從某個元素中心噴彩帶 */
export function confettiAt(el, n) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  confetti(n, r.left + r.width / 2, r.top + r.height / 2);
}

/** 大量彩帶（成績好時） */
export function celebrate() {
  confetti(150);
  setTimeout(() => confetti(120, cv.width * 0.25, cv.height * 0.3), 400);
  setTimeout(() => confetti(120, cv.width * 0.75, cv.height * 0.3), 800);
}

/** 畫面中央閃一下大字，例如「🔥 3 連擊！」 */
export function flash(text) {
  const s = document.getElementById('streak');
  s.textContent = text; s.classList.remove('show'); void s.offsetWidth; s.classList.add('show');
}

/** 搖晃元素（答錯時） */
export function shake(el) {
  if (!el) return;
  el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
}

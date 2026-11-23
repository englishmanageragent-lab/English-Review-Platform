// ============================================================
// 網址路由：用 # 後面的文字切換頁面（例如 #/grammar?units=U3,U4）
// 用 # 是因為 GitHub Pages 只有一個 index.html，這樣重新整理不會 404
// ============================================================

/** 解析目前網址 → { path: 'grammar', params: URLSearchParams } */
export function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, query = ''] = h.split('?');
  return { path: path || 'home', params: new URLSearchParams(query) };
}

/** 切換頁面 */
export function go(path, params) {
  const q = params ? '?' + new URLSearchParams(params).toString().replace(/%2C/g, ',') : '';
  const target = `#/${path}${q}`;
  if (location.hash === target) dispatchEvent(new HashChangeEvent('hashchange'));
  else location.hash = target;
}

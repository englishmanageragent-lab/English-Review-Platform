# AGENTS.md — 專案規則（給 Codex、Claude 等 AI 程式助理）

## 專案目的
高中英文課堂複習網站（GitHub Pages）。老師只會新增或修改 `units/*.json` 與 `units/index.json`，網站必須自動產生所有練習。

## 原則
- 純靜態：HTML + CSS + 原生 JS（ES modules），沒有 build 步驟，沒有外部 CDN。
- **程式碼不得寫死任何單元內容**；所有題目、單字、課文都來自 `units/`。
- 資料格式以 `docs/data-schema.md` 為準；要改格式時，同時更新文件、驗證規則（`js/validate.js`）與既有資料，並保持向下相容（`schemaVersion`）。
- 介面繁體中文、手機優先；所有互動要在 iframe（Google 協作平台嵌入）裡也能正常顯示（解析面板不可用 `position: fixed` 固定在底部）。
- 學生資料只存 localStorage；成績只送到 `config.js` 的 `SUBMIT_URL`，格式要與 `apps-script/Code.gs` 相容。
- 老師不會寫程式：說明文件與回覆一律用繁體中文白話。
- 每次修改後執行 `node scripts/validate-units.mjs`（或打開 `#/teacher`），並用手機尺寸實際操作受影響的練習（`python3 tests/fake-server.py` 可攔截成績送出）。

## 目錄
```
index.html          入口（hash 路由：#/home、#/grammar?units=U3,U4 …）
config.js           SUBMIT_URL / SUBMIT_TOKEN / SITE_TITLE（老師會改）
css/style.css       樣式（body[data-theme] 切換文法紫色／單字藍綠色）
js/app.js           主程式：路由、頁首、學生資料檢查
js/router.js        解析 # 網址
js/data.js          讀 units/、解析課文挖空
js/student.js       班級／座號／姓名
js/submit.js        成績送出、失敗暫存與重送
js/result.js        共用成績頁
js/validate.js      資料檢查規則（老師頁與 Node 腳本共用）
js/sound.js         Web Audio 音效
js/confetti.js      彩帶、連擊大字、搖晃
js/weak.js          「還不熟」單字清單
js/activities/      home、grammar、flashcards、cloze、vocab-game、teacher
units/              index.json + 各單元 JSON
apps-script/        Code.gs（Google Apps Script，老師手動部署，請勿改格式）
scripts/            validate-units.mjs
tests/fake-server.py 本機測試伺服器（假的 Apps Script，記錄送出的成績）
reference/          舊版單頁 HTML（設計參考）
docs/               data-schema.md
prompts/            給 Claude 的提示（產生單元資料、錯題分析）
```

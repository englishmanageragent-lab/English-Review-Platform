# 給 Codex 的建置指令（第一次建立網站時，整段貼給 Codex）

請在這個 repo 建立一個「高中英文課堂複習網站」，部署在 GitHub Pages。我是英文老師，不太會寫程式；網站要能在未來只靠新增 `units/*.json` 資料檔就自動產生新單元的練習，不需要改程式。

先閱讀：`AGENTS.md`、`docs/data-schema.md`、`units/` 的範例資料（U3、U4），以及 `reference/` 的兩個 HTML（我已經在用的版本，請保留它們的玩法、視覺與音效風格，但改寫成資料驅動、模組化的架構）。

## 技術要求
- 純 HTML + CSS + 原生 JavaScript（ES modules），**不需要 build 步驟**，push 到 main 就能在 GitHub Pages 運作。不使用框架、不使用外部 CDN（音效用 Web Audio API 合成，彩帶用 canvas，發音用 speechSynthesis）。
- 用 hash 路由（`#/home`、`#/grammar?units=U3,U4`…），GitHub Pages 才不會 404。
- 介面繁體中文，手機優先（390px 寬也要好用），電腦也要能用。

## 頁面與功能
1. **首頁**：從 `units/index.json` 讀出已發布單元，學生可勾選一個或多個單元一起複習（例如 U3＋U4）。下方是四種練習的入口。
2. **學生資料**：第一次進入時填「班級、座號、姓名」（必填，存在 localStorage，可修改）。之後每個成績都帶這些資料。
3. **文法挑戰**（參考 reference/grammar-challenge.html）：從所選單元的 `grammarQuestions` 出題，依文法點分關，跨單元對照題（points 含兩個單元）放最後一關。題數可選 10／20／全部。選項隨機排序。挑戰模式每題 30 秒＋速度加分，練習模式不限時。提示、即時對錯與解析、連擊、成績頁（星等、各文法點答對率、錯題檢討、只練錯題）。
4. **單字卡**（參考 reference/vocab-review.html 的單字卡分頁）：翻牌、發音、課文原句與位置、還不熟清單（localStorage）、洗牌、只看還不熟。
5. **課文填空**（參考 vocab-review.html 的課文填空）：依 `reading.parts` 分段，Word Bank 固定在上方；基礎模式點空格再點字，進階模式看原形自己打。**每填一格立刻判斷對錯並顯示解析**（why、tip、位置、發音），答錯直接顯示正確答案並跳下一格。完成後成績頁、只練錯的空格、下一部分。
   - 解析面板請不要用 position:fixed 固定在視窗底部，改成「顯示在剛填的那一格所在段落下方」或在 iframe 內也看得到的方式（網站也可能被嵌進 Google 協作平台）。
6. **單字挑戰**（參考 vocab-review.html 的單字挑戰）：20 題混合題型（課文填空、看中文選英文、看英文選中文、拼字、課文位置），選項全部小寫以免洩漏答案。
7. **老師頁** `#/teacher`（不需要密碼，不放在首頁明顯位置）：列出每個單元的題數、單字數、資料檢查結果（例如挖空字找不到對應單字、答案索引錯誤、重複 id），方便我上傳新資料後確認。

## 成績與錯題回傳（重要）
- 每次完成任何練習，把結果 POST 到 Google Apps Script（程式碼在 `apps-script/Code.gs`，我會自己部署並把網址填進設定）。
- 設定檔 `config.js`：`SUBMIT_URL`、`SUBMIT_TOKEN`、`SITE_TITLE`。`SUBMIT_URL` 是空字串時就不回傳（本機測試用）。
- 送出格式（`Content-Type: text/plain`，避免 CORS preflight；用 `fetch(..., {method:'POST', mode:'no-cors'})`）：
```json
{ "token":"...", "attemptId":"uuid", "student":{"class":"201","seat":"15","name":"王小明"},
  "activity":"grammar | flashcards | cloze | vocab-game", "units":["U3","U4"], "mode":"challenge | practice | easy | hard",
  "score":2450, "correct":18, "total":24, "durationSec":312, "userAgent":"...",
  "items":[ { "id":"U4-G-07", "type":"grammar", "unit":"U4", "points":["U3-G1","U4-G2"], "word":"",
              "prompt":"題目文字", "given":"學生選的選項文字", "answer":"正確選項文字",
              "correct":false, "usedHint":true, "timeSec":12.4, "timedOut":false } ] }
```
- `items` 要包含**每一題**（答對答錯都要），單字類題目 `word` 填單字原形、`points` 留空陣列。單字卡只回傳「還不熟／記住了」的點選紀錄（type: "flashcard"，correct = 記住了）。
- 送出失敗要暫存在 localStorage，下次開網站自動重送；成績頁顯示「✅ 已送出給老師」或「⚠️ 稍後會自動重送」。
- 仍保留成績頁可截圖。

## 品質要求
- 寫 `scripts/validate-units.mjs`（Node，零依賴）檢查所有單元資料，並加 GitHub Action：push 時自動跑驗證。
- 寫簡單的測試或用 Playwright 手動驗證：手機尺寸跑完每一種練習、送出成績（可用假的 SUBMIT_URL 攔截請求檢查 payload）。
- 程式碼加中文註解；README 用中文寫給老師看：如何本機預覽（`python3 -m http.server`）、如何新增單元、如何設定 Apps Script、如何開啟 GitHub Pages。

完成後請告訴我：檔案結構、我需要手動做的設定步驟、以及你測試了哪些情境。

# 單元資料格式（units/*.json）

每個單元一個 JSON 檔，放在 `units/`，並登記在 `units/index.json`。網站只讀資料，不需要改程式。

## units/index.json
```json
{ "schemaVersion": 1,
  "units": [ { "id": "U3", "file": "U3.json", "title": "Unit 3 ...", "published": true } ] }
```
`published: false` 的單元不會出現在學生畫面（可以先放著備課）。
`lesson`（選用）：這個單元互動課文頁的路徑，例如 `lessons/view/?u=U3`（資料放在 `lessons/data/U3.json`）。有填的話，首頁會出現「課文講解」連結。

## 單元檔欄位
| 欄位 | 說明 |
|---|---|
| `schemaVersion` | 固定 1 |
| `id` | 單元代號，例如 `U5`（全站唯一） |
| `book`, `unit`, `title`, `pages` | 課本資訊 |
| `grammar[]` | 本課文法點：`id`（如 `U5-G1`）、`title`、`pattern`、`rule[]`、`examples[]`、`textbookPages` |
| `grammarQuestions[]` | 文法選擇題（見下） |
| `vocabulary[]` | 單字／片語（見下） |
| `reading` | 課文：`paragraphs[]`、`parts[]`、`note` |

### grammarQuestions[]
```json
{ "id": "U4-G-07", "points": ["U3-G1","U4-G2"], "prompt": "...", "options": ["A","B","C","D"],
  "answer": 1, "hint": "...", "explanation": "...", "difficulty": 1 }
```
- `answer` 是 `options` 的索引（0 起算）。每題恰好 4 個選項、唯一正確答案。
- `points` 可以跨單元引用文法點 id（用於對照題與錯題分析）。
- `difficulty`：1 基礎、2 中等、3 挑戰。

### vocabulary[]
```json
{ "id": "U3-V-gather", "word": "gather", "type": "word", "pos": "v.", "zh": "收集，聚集",
  "form": "gathering", "sentence": "Dr. Samuel West was interested in [gathering] some of these ...",
  "location": { "page": 56, "paragraph": 1, "line": "8" },
  "why": "be interested in + V-ing，所以要用 gathering。", "tip": "be interested in + V-ing" }
```
- `type`：`word` 或 `phrase`。
- `form`：課文中實際出現的形式（填空的正確答案）。
- `sentence`：課文原句，`[ ]` 標出 `form`。
- `why`：為什麼這裡要填這個字／形式（課文填空解析用）。

### reading
- `paragraphs[]`：每段一個字串。`[[form]]` 表示挖空，內容必須等於某個 vocabulary 的 `form`（不分大小寫）。`|` 表示換行（課本框內的句子）。
- 同一個字在課文出現多次時，只挖空一次。
- `parts[]`：分段練習的段落範圍（1 起算、含頭尾），例如 `[[1,3],[4,5]]`。

## 網站怎麼使用這些欄位（給維護者）
- **文法挑戰**：每題依 `points[0]` 分關，關卡順序＝各單元 `grammar[]` 的順序；`points` 跨兩個以上單元的題目放在最後一關「跨單元對照」。成績頁的「各文法點答對率」用 `points` 計算，名稱取自 `grammar[].title`。
- **單字卡**：顯示 `word`、`pos`、`zh`、`sentence`（`[ ]` 會被螢光標示）、`location`、`tip`。
- **課文填空**：`[[ ]]` 依 `form` 對應到單字；解析顯示 `why`、`tip`、`location`。進階模式的 Word Bank 顯示 `word`（原形）。
- **單字挑戰**：`type` 用來讓片語和片語比、單字和單字比；`pos` 第一個字母相同的會優先當干擾選項；`word` 含「…」的不出拼字題。
- 沒寫 `form` 時用 `word`；沒寫 `parts` 時整篇課文當一段。

## 檢查資料
- 網站的 `#/teacher` 頁面會直接檢查（不用安裝任何東西）。
- 電腦有 Node 時：`node scripts/validate-units.mjs`。GitHub 上每次 push 也會自動執行（`.github/workflows/validate.yml`）。
- 兩者用的是同一份規則：`js/validate.js`。要新增檢查規則，改這個檔案即可。

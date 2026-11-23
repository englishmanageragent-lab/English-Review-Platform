# 給 Claude：把課本 PDF 轉成單元資料檔

（上傳課本 PDF，再貼上以下指令。附上 `docs/data-schema.md` 和一個範例檔，例如 `units/U4.json`，效果最好。）

我會上傳【第 X 課】的課本 PDF。請依照附件 `data-schema.md` 的格式，產生 `units/UX.json`，內容要能直接放進我的複習網站。

做法：
1. pdftotext 常會漏字母，請把課文頁、GRAMMAR 頁、VOCABULARY 頁轉成圖片，逐頁親自看過再轉錄。
2. `grammar`：整理本課每個 GRAMMAR 句型（pattern、規則重點、課本例句、頁碼）。id 用 `UX-G1`、`UX-G2`…
3. `grammarQuestions`：每個文法點 10–12 題四選一，改寫自課本例句與 Let's Try，刻意設計常見易錯陷阱，並加 2–4 題和前面單元相關句型的對照題（points 填兩個文法點 id）。每題要有 hint 和繁中 explanation，答案唯一、不能有爭議。
4. `vocabulary`：課文中有標號的重點單字與片語全部收錄（Words for Production ＋ 片語），包含：課文中的實際形式 `form`、課文原句（用 [ ] 標出 form）、頁碼／段落／行號、`why`（為什麼這裡用這個字和這個形式，結合上下文與文法）、`tip`（衍生字、搭配用法、易混淆字）。
5. `reading.paragraphs`：課文全文逐段轉錄，把每個重點字的 form 用 [[ ]] 挖空（同一個字只挖第一次或最有教學意義的那次），框內句子用 | 分隔。`parts` 把課文分成 2–3 段，每段大約 10–14 個空格。
6. 產出後自己檢查：每個 [[ ]] 都對應到一個 vocabulary.form、每個 vocabulary 都有在課文中被挖空、answer 索引正確、id 不重複、行號與課本圖片一致。

最後給我：`UX.json` 檔案，以及要加進 `units/index.json` 的那一行。並列出我需要人工核對的地方（例如看不清楚的字、行號不確定的地方）。

# 網域文件

說明工程技能在探索這個 repo 時，該如何消費網域文件。

## 探索前先讀

- 根目錄的 **`GLOSSARY.md`**
- **`docs/adr/`**：讀與即將改動區域相關的 ADR

若這些檔案不存在，**安靜地繼續**：不要特別提出，也不要主動建議先建立。`/domain-modeling`（經由 `/grill-with-docs` 與 `/improve-codebase-architecture`）會在術語或決策真正定案時才建立。

## 檔案結構

single-context（本 repo）：

```
/
├── GLOSSARY.md
├── docs/adr/
│   └── 0001-frontend-ai-logic-for-summaries.md
└── src/
```

## 使用 glossary 的詞彙

產出（issue 標題、重構提案、假設、測試名稱）提到網域概念時，使用 `GLOSSARY.md` 定義的詞，不要漂移到 glossary 明確列為 Avoid 的同義詞。

需要的概念還沒進 glossary 時，這是個訊號：要嘛你在發明專案沒用的語言（重新考慮），要嘛真的有缺口（記下來給 `/domain-modeling`）。

## 標示 ADR 衝突

若產出與既有 ADR 矛盾，明確指出，不要默默覆蓋：

> _與 ADR-0007（event-sourced orders）衝突，但值得重啟討論，因為…_

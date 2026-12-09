## 規則
- 一律使用繁體中文進行對話與撰寫註解。
- 修改程式碼前，先簡要說明修改計畫。
- 環境變數及 API Keys 必須放 .env.local，嚴禁硬編碼在程式碼裡

## 技術棧
- 前端：React + Vite + TypeScript + Tailwind
- 驗證與資料庫：Firebase Auth + Cloud Firestore
- 部署：Firebase Hosting

## Agent skills

### Issue tracker

Issues 與 specs 放在 GitHub Issues（`xxSkylaxx/SPA`），用 `gh` CLI 操作。見 `docs/agents/issue-tracker.md`。

### Triage labels

沿用五個預設 triage 標籤：`needs-triage`、`needs-info`、`ready-for-agent`、`ready-for-human`、`wontfix`。見 `docs/agents/triage-labels.md`。

### Domain docs

single-context：根目錄 `GLOSSARY.md` + `docs/adr/`。見 `docs/agents/domain.md`。

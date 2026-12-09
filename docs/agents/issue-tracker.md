# Issue tracker：GitHub

這個 repo 的 issue 與 spec 都放在 GitHub Issues（`xxSkylaxx/SPA`），一律用 `gh` CLI 操作。

本機 `gh` 安裝在 `C:\Program Files\GitHub CLI\gh.exe`；若 PATH 找不到 `gh`，用完整路徑呼叫。

## 慣例

- **建立 issue**：`gh issue create --title "..." --body "..."`
- **讀取 issue**：`gh issue view <number> --json number,title,body,labels,comments`
- **列出 issue**：`gh issue list --state open --json number,title,body,labels,comments --jq '[.[] | {number, title, body, labels: [.labels[].name], comments: [.comments[].body]}]'`，搭配 `--label`、`--state` 篩選
- **設為子 issue**：`gh issue create --parent <parent> ...` 或 `gh issue edit <parent> --add-sub-issue <child>`（gh 2.94+）。舊版：`gh api --method POST repos/<owner>/<repo>/issues/<parent>/sub_issues -F sub_issue_id=<child-db-id>`。若無法用 sub-issue，在子 issue 開頭寫 `Part of #<parent>`
- **相依關係**：用 GitHub 原生 issue dependencies。`gh issue create --blocked-by <n>,<n>` 或 `gh issue edit <child> --add-blocked-by <blocker>`（gh 2.94+）。舊版：`gh api --method POST repos/<owner>/<repo>/issues/<child>/dependencies/blocked_by -F issue_id=<blocker-db-id>`，db-id 由 `gh api repos/<owner>/<repo>/issues/<n> --jq .id` 取得（不是 `#number`）。原生功能不可用時，在子 issue 開頭寫 `Blocked by: #<n>, #<n>`。所有 blocker 都 closed 才算解除
- **計算未關閉的 blocker**：`gh api repos/<owner>/<repo>/issues/<n> --jq .issue_dependencies_summary.blocked_by`（0 表示可以開始）
- **留言**：`gh issue comment <number> --body "..."`
- **加 / 移除標籤**：`gh issue edit <number> --add-label "..."` / `--remove-label "..."`
- **關閉**：先留言說明，再 `gh issue close <number>`

repo 由 `git remote -v` 推得；在 clone 內執行時 `gh` 會自動判斷。

只在自己的 repo 開 issue。若 `gh repo view --json nameWithOwner` 顯示的目標不是 `xxSkylaxx/SPA`（例如 fork 的 upstream），先向使用者確認。

## PR 作為 triage 入口

**PRs as a request surface: no.**

## 當技能說「發佈到 issue tracker」

建立一個 GitHub issue。

## 當技能說「讀取相關 ticket」

用上面的「讀取 issue」。

## Wayfinding 操作

供 `/wayfinder` 使用。map 是一個 issue，ticket 是它的子 issue。

- **Map**：單一 issue，標籤 `wayfinder:map`，存 Notes / Decisions-so-far / Fog
- **Child ticket**：以 sub-issue 連到 map；標籤 `wayfinder:<type>`（`research`/`prototype`/`grilling`/`task`）。認領後指派給執行者
- **Blocking**：見上方「相依關係」
- **Frontier 查詢**：列出 map 的未關閉子 issue，剔除有未關閉 blocker 或已有 assignee 的，依 map 順序取第一個
- **認領**：`gh issue edit <n> --add-assignee @me`
- **結案**：留言答案 → `gh issue close <n>` → 把重點與連結追加到 map 的 Decisions-so-far

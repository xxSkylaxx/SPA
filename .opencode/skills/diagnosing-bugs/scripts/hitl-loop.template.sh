#!/usr/bin/env bash
# 人機互動的繁殖循環。
# 複製此文件，編輯以下步驟，然後執行它。
# 代理運行腳本；用戶按照終端中的提示進行操作。
#
# 用途：
#   重擊hitl-loop.template.sh
#
# 兩個幫手：
#   步驟“<指令>”→顯示指令，等待回車
#   捕獲 VAR“<問題>”→ 顯示問題，將響應讀入 VAR
#
# 最後，捕獲的值被打印爲 KEY=VALUE 供代理解析。
#
# `capture` 將其值打印回終端，由代理讀取它，
# 因此，捕獲觀察結果，並以 `step` 的身份登錄用戶。

set -euo pipefail

step() {
  printf '\n>>> %s\n' "$1"
  read -r -p "    [Enter when done] " _
}

capture() {
  local var="$1" question="$2" answer
  printf '\n>>> %s\n' "$question"
  read -r -p "    > " answer
  printf -v "$var" '%s' "$answer"
}

# ---編輯如下---------------------------------------------------------

step "Open the app at http://localhost:3000 and sign in."

capture ERRORED "Click the 'Export' button. Did it throw an error? (y/n)"

capture ERROR_MSG "Paste the error message (or 'none'):"

# --- 編輯上面---------------------------------------------------------

printf '\n--- Captured ---\n'
printf 'ERRORED=%s\n' "$ERRORED"
printf 'ERROR_MSG=%s\n' "$ERROR_MSG"

# 在前端使用 Firebase AI Logic 產生財務摘要

個人財務儀表板只需要在使用者開啟頁面時，依去識別化彙總產生一段文字摘要。我們選擇 Firebase AI Logic Web SDK（Gemini Developer API）搭配 App Check，而不是自建 Cloud Functions，也不把 Gemini 金鑰放進前端；Firebase 設定值放 `.env.local`。日後若需要讓 AI 讀取原始交易或伺服器端私密金鑰，再改走 Cloud Functions 搭配 Secret Manager。

const fallbackMessage = '操作失敗，請稍後再試。'

const messages: Record<string, string> = {
  'auth/email-already-in-use': '這個 Email 已經註冊過了，請直接登入。',
  'auth/invalid-email': 'Email 格式不正確。',
  'auth/weak-password': '密碼至少需要 6 個字元。',
  'auth/user-not-found': '找不到這個 Email 的帳號。',
  'auth/wrong-password': 'Email 或密碼不正確。',
  'auth/invalid-credential': 'Email 或密碼不正確。',
  'auth/too-many-requests': '嘗試次數過多，請稍後再試。',
  'auth/network-request-failed': '網路連線失敗，請確認連線後再試。',
}

/** 將 Firebase Auth 的錯誤碼轉成可直接顯示的繁體中文訊息。 */
export function authErrorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error) {
    const code = String((error as { code: unknown }).code)

    return messages[code] ?? fallbackMessage
  }

  return fallbackMessage
}

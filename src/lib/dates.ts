const TAIPEI_TIME_ZONE = 'Asia/Taipei'

const taipeiDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TAIPEI_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** 交易日期一律以台灣日曆日 `YYYY-MM-DD` 表示，避免轉成 UTC 造成跨日位移。 */
export type TransactionDate = string

/** 取得台灣時間的今天，供日期欄位預設值使用。 */
export function todayInTaipei(): TransactionDate {
  return taipeiDateFormatter.format(new Date())
}

/** 驗證 `YYYY-MM-DD` 格式且實際存在的台灣日期字串。 */
export function isTransactionDate(value: string): value is TransactionDate {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }

  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))

  // 以 UTC 回推比對，擋掉「2026-02-30」這類格式正確但不存在的日期。
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
}

/** 將日期字串顯示為設計規範的 `YYYY/MM/DD`，不經過時區轉換。 */
export function formatTransactionDate(date: TransactionDate): string {
  return date.replace(/-/g, '/')
}

/** 取得日期所屬月份鍵值，例如 `2026-01`。 */
export function monthKey(date: TransactionDate): string {
  return date.slice(0, 7)
}

/** 將月份鍵值顯示為台灣讀者理解的 `2026 年 1 月`。 */
export function formatMonth(month: string): string {
  const [year, numericMonth] = month.split('-')

  return `${year} 年 ${Number(numericMonth)} 月`
}

/** 以月份鍵值加減月份，例如 `2026-01` 往前一個月是 `2025-12`。 */
export function shiftMonth(month: string, offset: number): string {
  const [year, numericMonth] = month.split('-').map(Number)
  const date = new Date(Date.UTC(year, numericMonth - 1 + offset, 1))

  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`
}

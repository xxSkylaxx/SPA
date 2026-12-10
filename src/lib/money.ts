/** 金額語意色調：收入、支出、中性（例如淨額）。 */
export type AmountTone = 'income' | 'expense' | 'neutral'

const groupedNumber = new Intl.NumberFormat('zh-TW', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

const MINUS_SIGN = '\u2212'

function pickSign(value: number, tone: AmountTone): string {
  if (tone === 'income') {
    return '+'
  }

  if (tone === 'expense') {
    return MINUS_SIGN
  }

  if (value > 0) {
    return '+'
  }

  if (value < 0) {
    return MINUS_SIGN
  }

  return ''
}

/**
 * 統一的 TWD 金額格式：`NT$`、千分位、固定正負號（負號用 U+2212）、零位小數。
 * 所有金額顯示都必須經過這裡，不得在各頁自行串字串。
 */
export function formatAmount(
  value: number,
  tone: AmountTone = 'neutral',
): string {
  const magnitude = groupedNumber.format(Math.abs(value))

  return `${pickSign(value, tone)}NT$${magnitude}`
}

/**
 * 解析使用者輸入的新台幣金額：允許千分位逗號與前後空白，
 * 只接受大於 0 的整數；無法解析時回傳 null。
 */
export function parseAmountInput(input: string): number | null {
  const trimmed = input.trim()

  // 允許「1280」與千分位「1,280」，但拒絕「1,2,3」這類錯誤分組。
  const normalized = /^\d+$/.test(trimmed)
    ? trimmed
    : /^\d{1,3}(,\d{3})+$/.test(trimmed)
      ? trimmed.replace(/,/g, '')
      : null

  if (normalized === null) {
    return null
  }

  const amount = Number(normalized)

  return Number.isSafeInteger(amount) && amount > 0 ? amount : null
}

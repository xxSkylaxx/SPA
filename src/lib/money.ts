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

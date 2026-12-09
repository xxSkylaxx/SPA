import { formatAmount, type AmountTone } from '../lib/money'

type AmountProps = {
  value: number
  tone?: AmountTone
  className?: string
}

const toneClass: Record<AmountTone, string> = {
  income: 'text-income',
  expense: 'text-expense',
  neutral: 'text-fg',
}

/**
 * 金額專用元件：等寬數字、固定正負號與語意色調。
 * 樣式只透過語意 token，不接受任意顏色。
 */
export default function Amount({
  value,
  tone = 'neutral',
  className,
}: AmountProps) {
  return (
    <span className={`ds-amount ${toneClass[tone]} ${className ?? ''}`.trim()}>
      {formatAmount(value, tone)}
    </span>
  )
}

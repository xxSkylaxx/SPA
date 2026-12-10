import type { SelectHTMLAttributes } from 'react'

type SelectFieldProps = SelectHTMLAttributes<HTMLSelectElement> & {
  id: string
  label: string
  invalid?: boolean
  describedBy?: string
}

/**
 * 下拉選單欄位：與 `FormField` 共用外觀與無障礙契約，
 * 讓表單與篩選器的選單不必各自重寫 class。
 */
export default function SelectField({
  id,
  label,
  invalid = false,
  describedBy,
  className,
  children,
  ...selectProps
}: SelectFieldProps) {
  const classes = [
    'mt-1 block min-h-11 w-full rounded-md border bg-surface px-3 py-2 text-base text-fg',
    invalid ? 'border-danger' : 'border-border',
    className ?? '',
  ]
    .join(' ')
    .trim()

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-fg">
        {label}
      </label>
      <select
        id={id}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className={classes}
        {...selectProps}
      >
        {children}
      </select>
    </div>
  )
}

import type { InputHTMLAttributes } from 'react'

type FormFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  id: string
  label: string
  invalid?: boolean
  describedBy?: string
}

/**
 * 表單欄位：標籤在上、錯誤樣式（邊框）與 `aria-describedby` 一致，
 * 讓所有表單共用同一套無障礙契約。
 */
export default function FormField({
  id,
  label,
  invalid = false,
  describedBy,
  className,
  ...inputProps
}: FormFieldProps) {
  const classes = [
    'mt-1 block min-h-11 w-full rounded-md border bg-surface px-3 py-2 text-base text-fg placeholder:text-fg-subtle',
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
      <input
        id={id}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className={classes}
        {...inputProps}
      />
    </div>
  )
}

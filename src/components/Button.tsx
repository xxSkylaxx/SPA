import type { ButtonHTMLAttributes } from 'react'

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  fullWidth?: boolean
}

const variantClass: Record<ButtonVariant, string> = {
  primary:
    'bg-primary px-4 text-on-primary hover:bg-primary-hover disabled:opacity-60',
  secondary:
    'border border-border-strong px-3 text-fg hover:bg-surface-raised disabled:opacity-60',
  ghost: 'px-1 text-primary hover:text-primary-hover',
  danger:
    'bg-danger px-4 text-on-primary hover:opacity-90 disabled:opacity-60',
}

/** 共用按鈕：統一高度、觸控區與四種變體。 */
export default function Button({
  variant = 'primary',
  fullWidth = false,
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  const classes = [
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-md text-sm font-medium transition-colors disabled:cursor-not-allowed',
    variantClass[variant],
    fullWidth ? 'w-full' : '',
    className ?? '',
  ]
    .join(' ')
    .trim()

  return <button type={type} className={classes} {...props} />
}

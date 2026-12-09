import type { ComponentType, ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import Button from './Button'
import {
  BudgetIcon,
  GoalsIcon,
  OverviewIcon,
  TransactionsIcon,
} from './NavIcons'

type NavItem = {
  to: string
  label: string
  Icon: ComponentType<{ className?: string }>
}

const navItems: NavItem[] = [
  { to: '/dashboard', label: '總覽', Icon: OverviewIcon },
  { to: '/transactions', label: '交易', Icon: TransactionsIcon },
  { to: '/budgets', label: '預算', Icon: BudgetIcon },
  { to: '/goals', label: '目標', Icon: GoalsIcon },
]

const sideLinkClass = ({ isActive }: { isActive: boolean }) =>
  [
    'flex min-h-11 items-center justify-center gap-3 rounded-md px-3 text-sm transition-colors lg:justify-start',
    isActive
      ? 'bg-primary/10 font-medium text-primary'
      : 'text-fg-muted hover:bg-surface-raised hover:text-fg',
  ].join(' ')

const bottomLinkClass = ({ isActive }: { isActive: boolean }) =>
  [
    'flex min-h-14 flex-col items-center justify-center gap-1 px-2 py-2 text-xs transition-colors',
    isActive
      ? 'bg-primary/10 font-medium text-primary'
      : 'text-fg-muted hover:bg-surface-raised hover:text-fg',
  ].join(' ')

/** 側欄與底部導覽共用同一份項目清單，避免兩處各自維護。 */
function NavLinks({ variant }: { variant: 'side' | 'bottom' }) {
  return (
    <>
      {navItems.map(({ to, label, Icon }) => (
        <li key={to}>
          <NavLink
            to={to}
            aria-label={label}
            className={variant === 'side' ? sideLinkClass : bottomLinkClass}
          >
            <Icon className="size-5 shrink-0" />
            <span
              className={variant === 'side' ? 'sr-only lg:not-sr-only' : undefined}
            >
              {label}
            </span>
          </NavLink>
        </li>
      ))}
    </>
  )
}

/**
 * 全站共用的 App Shell：TopBar、桌機側欄、平板圖示列、手機底部導覽。
 * 版面與導覽行為由 0002 設計基礎票定義，頁面只負責內容。
 */
export default function AppShell({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth()

  return (
    <div className="min-h-dvh bg-bg text-fg sm:grid sm:grid-cols-[72px_minmax(0,1fr)] sm:grid-rows-[auto_1fr] lg:grid-cols-[240px_minmax(0,1fr)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:text-on-primary"
      >
        跳至主要內容
      </a>

      <div className="sm:col-span-2">
        <header className="sticky top-0 z-20 h-[52px] border-b border-border bg-surface sm:h-14">
          <div className="mx-auto flex h-full max-w-[1200px] items-center gap-4 px-4 sm:px-6 min-[1440px]:px-8">
            <Link to="/dashboard" className="text-lg font-semibold text-fg">
              個人財務
            </Link>

            <div className="ml-auto flex items-center gap-3">
              {user?.email ? (
                <span className="hidden max-w-64 truncate text-sm text-fg-muted sm:inline">
                  {user.email}
                </span>
              ) : null}
              <Button variant="secondary" onClick={() => void signOut()}>
                登出
              </Button>
            </div>
          </div>
        </header>
      </div>

      <nav
        aria-label="主要導覽"
        className="hidden border-r border-border bg-surface sm:sticky sm:top-14 sm:block sm:h-[calc(100dvh-3.5rem)] sm:self-start sm:overflow-y-auto"
      >
        <ul className="flex flex-col gap-1 p-2 lg:p-3">
          <NavLinks variant="side" />
        </ul>
      </nav>

      <div className="min-w-0">
        <main
          id="main-content"
          className="mx-auto w-full max-w-[1200px] px-4 py-6 pb-24 sm:px-6 sm:pb-8 min-[1440px]:px-8"
        >
          {children}
        </main>
      </div>

      <nav
        aria-label="主要導覽"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] sm:hidden"
      >
        <ul className="grid grid-cols-4">
          <NavLinks variant="bottom" />
        </ul>
      </nav>
    </div>
  )
}

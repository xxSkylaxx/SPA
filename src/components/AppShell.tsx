import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  isActive ? 'text-primary font-medium' : 'text-fg-muted hover:text-fg'

/**
 * 最小可用的應用外殼。完整 App Shell（側欄、底部導覽、12 欄格線）
 * 由 0002 的設計基礎票實作，這裡只提供語意化結構。
 */
export default function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-bg text-fg">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-6 py-3">
          <Link to="/dashboard" className="text-lg font-semibold">
            個人財務
          </Link>
          <nav aria-label="主要導覽">
            <ul className="flex items-center gap-4 text-sm">
              <li>
                <NavLink to="/login" className={navLinkClass}>
                  登入
                </NavLink>
              </li>
              <li>
                <NavLink to="/dashboard" className={navLinkClass}>
                  儀表板
                </NavLink>
              </li>
            </ul>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-[1200px] px-6 py-8">{children}</main>
    </div>
  )
}

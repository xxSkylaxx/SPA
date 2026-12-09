import type { ReactNode } from 'react'
import Amount from '../components/Amount'
import PageHeader from '../components/PageHeader'

type DashboardCardProps = {
  title: string
  titleId: string
  className?: string
  children: ReactNode
}

function DashboardCard({
  title,
  titleId,
  className,
  children,
}: DashboardCardProps) {
  return (
    <article
      aria-labelledby={titleId}
      className={`rounded-lg border border-border bg-surface p-4 lg:p-6 ${className ?? ''}`}
    >
      <h2 id={titleId} className="text-lg font-medium text-fg">
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </article>
  )
}

export default function DashboardPage() {
  return (
    <section aria-labelledby="dashboard-title" className="space-y-6">
      <PageHeader
        titleId="dashboard-title"
        title="儀表板"
        description="當月現金流、見解、預算與財務目標會顯示在這裡。"
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12 lg:gap-6">
        <DashboardCard
          titleId="cashflow-title"
          title="當月現金流"
          className="sm:col-span-1 lg:col-span-7"
        >
          <dl className="grid gap-4 sm:grid-cols-3">
            <div>
              <dt className="text-xs text-fg-subtle">收入</dt>
              <dd className="mt-1 text-2xl font-semibold">
                <Amount value={0} tone="income" />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-fg-subtle">支出</dt>
              <dd className="mt-1 text-2xl font-semibold">
                <Amount value={0} tone="expense" />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-fg-subtle">淨額</dt>
              <dd className="mt-1 text-2xl font-semibold">
                <Amount value={0} tone="neutral" />
              </dd>
            </div>
          </dl>
          <p className="mt-4 text-xs text-fg-subtle">
            目前是骨架階段，還沒有交易資料。
          </p>
        </DashboardCard>

        <DashboardCard
          titleId="insights-title"
          title="見解"
          className="sm:col-span-1 lg:col-span-5"
        >
          <p className="text-sm text-fg-muted">
            累積交易後，這裡會顯示支出變化的原因與可採取的行動。
          </p>
        </DashboardCard>

        <DashboardCard
          titleId="budget-title"
          title="預算進度"
          className="sm:col-span-1 lg:col-span-5"
        >
          <p className="text-sm text-fg-muted">
            設定當月預算後，這裡會顯示已使用比例與剩餘金額。
          </p>
        </DashboardCard>

        <DashboardCard
          titleId="recent-title"
          title="最近交易"
          className="sm:col-span-1 lg:col-span-7"
        >
          <p className="text-sm text-fg-muted">
            還沒有交易。新增交易後會出現在這裡。
          </p>
        </DashboardCard>
      </div>
    </section>
  )
}

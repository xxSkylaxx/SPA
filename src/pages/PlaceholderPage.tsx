import PageHeader from '../components/PageHeader'

type PlaceholderPageProps = {
  title: string
  titleId: string
  description: string
  emptyMessage: string
}

/** 尚未實作頁面功能時的共用空狀態；只呈現殼層，不含業務邏輯。 */
export default function PlaceholderPage({
  title,
  titleId,
  description,
  emptyMessage,
}: PlaceholderPageProps) {
  return (
    <section aria-labelledby={titleId} className="space-y-6">
      <PageHeader titleId={titleId} title={title} description={description} />
      <p className="rounded-lg border border-dashed border-border-strong bg-surface p-6 text-sm text-fg-muted">
        {emptyMessage}
      </p>
    </section>
  )
}

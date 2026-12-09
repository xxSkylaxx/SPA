type PageHeaderProps = {
  title: string
  titleId: string
  description?: string
}

/** 所有頁面共用的頁首：固定 h1 層級與說明文字行寬。 */
export default function PageHeader({
  title,
  titleId,
  description,
}: PageHeaderProps) {
  return (
    <header>
      <h1 id={titleId} className="text-2xl font-semibold">
        {title}
      </h1>
      {description ? (
        <p className="mt-1 max-w-[65ch] text-sm text-fg-muted">{description}</p>
      ) : null}
    </header>
  )
}

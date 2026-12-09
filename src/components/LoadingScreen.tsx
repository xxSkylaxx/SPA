/** 全頁載入狀態；認證檢查與登入頁共用。 */
export default function LoadingScreen() {
  return (
    <main
      role="status"
      aria-live="polite"
      aria-label="載入中"
      className="flex min-h-dvh items-center justify-center bg-bg px-4 text-fg"
    >
      <div className="w-full max-w-md space-y-4 rounded-lg border border-border bg-surface p-6">
        <div className="h-4 w-24 rounded-md bg-surface-raised" />
        <div className="h-8 w-40 rounded-md bg-surface-raised" />
        <div className="h-4 w-full rounded-md bg-surface-raised" />
        <div className="h-11 w-full rounded-md bg-surface-raised" />
        <div className="h-11 w-full rounded-md bg-surface-raised" />
        <span className="sr-only">載入中…</span>
      </div>
    </main>
  )
}

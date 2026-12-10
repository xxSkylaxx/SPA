import { useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '../auth/AuthProvider'
import Button from '../components/Button'
import FormField from '../components/FormField'
import PageHeader from '../components/PageHeader'
import {
  createCategory,
  ensureDefaultCategories,
  listCategories,
  type Category,
} from '../lib/categories'
import { initializeFirebase } from '../lib/firebase'

export default function TransactionsPage() {
  const { user } = useAuth()
  const { db } = initializeFirebase()
  const [categories, setCategories] = useState<Category[]>([])
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    if (!user) {
      return
    }

    let cancelled = false
    const uid = user.uid

    async function load() {
      setLoading(true)
      setLoadError(null)
      try {
        await ensureDefaultCategories(db, uid)
        const items = await listCategories(db, uid)
        if (!cancelled) {
          setCategories(items)
        }
      } catch {
        if (!cancelled) {
          setLoadError('載入類別失敗，請重新整理後再試。')
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void load()

    return () => {
      cancelled = true
    }
  }, [db, user])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user) {
      return
    }

    setError(null)
    setSubmitting(true)

    try {
      const result = await createCategory(db, user.uid, name)

      if (!result.ok) {
        setError(
          result.reason === 'duplicate'
            ? '這個類別名稱已存在，請改用其他名稱。'
            : '請輸入類別名稱。',
        )
        return
      }

      setName('')
      setCategories(await listCategories(db, user.uid))
    } catch {
      setError('新增類別失敗，請稍後再試。')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section aria-labelledby="transactions-title" className="space-y-6">
      <PageHeader
        titleId="transactions-title"
        title="交易"
        description="先管理你的類別，之後交易會使用這份清單。"
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-border bg-surface p-4 lg:p-6">
          <h2 className="text-lg font-medium text-fg">類別</h2>
          <p className="mt-1 text-sm text-fg-muted">
            系統會提供預設類別，你也可以新增自己的類別。
          </p>

          <form className="mt-4 space-y-4" onSubmit={handleSubmit}>
            <FormField
              id="category-name"
              label="類別名稱"
              name="categoryName"
              value={name}
              onChange={(event) => setName(event.target.value)}
              invalid={Boolean(error)}
              describedBy={error ? 'category-error' : undefined}
              autoComplete="off"
            />

            {error ? (
              <p id="category-error" role="alert" className="text-sm text-danger">
                {error}
              </p>
            ) : null}

            <Button type="submit" disabled={submitting}>
              {submitting ? '新增中…' : '新增類別'}
            </Button>
          </form>
        </div>

        <div className="rounded-lg border border-border bg-surface p-4 lg:p-6">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-medium text-fg">類別清單</h2>
            <p className="text-sm text-fg-muted">{categories.length} 個</p>
          </div>

          {loading ? (
            <p role="status" className="mt-4 text-sm text-fg-muted">
              載入中…
            </p>
          ) : loadError ? (
            <p role="alert" className="mt-4 text-sm text-danger">
              {loadError}
            </p>
          ) : categories.length === 0 ? (
            <p className="mt-4 text-sm text-fg-muted">目前沒有類別。</p>
          ) : (
            <ul
              aria-label="類別清單"
              className="mt-4 divide-y divide-border rounded-md border border-border"
            >
              {categories.map((category) => (
                <li
                  key={category.id}
                  className="flex min-h-11 items-center justify-between gap-4 px-3 py-2"
                >
                  <span className="text-sm text-fg">{category.name}</span>
                  <span className="text-xs text-fg-subtle">
                    {category.isDefault ? '預設' : '自訂'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <p className="rounded-lg border border-dashed border-border-strong bg-surface p-6 text-sm text-fg-muted">
        交易明細功能會在後續票券實作，目前先提供類別管理。
      </p>
    </section>
  )
}

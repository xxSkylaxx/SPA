import { useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '../auth/AuthProvider'
import Amount from '../components/Amount'
import Button from '../components/Button'
import FormField from '../components/FormField'
import PageHeader from '../components/PageHeader'
import {
  listBudgets,
  saveBudget,
  spentInMonth,
  type Budget,
} from '../lib/budgets'
import {
  ensureDefaultCategories,
  listCategories,
  type Category,
} from '../lib/categories'
import { formatMonth, monthKey, shiftMonth, todayInTaipei } from '../lib/dates'
import { initializeFirebase } from '../lib/firebase'
import { parseAmountInput } from '../lib/money'
import { listTransactions, type Transaction } from '../lib/transactions'

/** 上限輸入的驗證訊息，供總額與類別欄位共用。 */
const limitError = '請輸入大於 0 的整數，或留空表示不設定。'

/**
 * 解析上限輸入：空字串代表未設定（`undefined`），
 * 格式錯誤回傳 `null`，其餘回傳正整數。
 */
function readLimit(input: string): number | null | undefined {
  if (!input.trim()) {
    return undefined
  }

  return parseAmountInput(input)
}

export default function BudgetsPage() {
  const { user } = useAuth()
  const { db } = initializeFirebase()
  const currentMonth = monthKey(todayInTaipei())
  const [month, setMonth] = useState(currentMonth)
  const [categories, setCategories] = useState<Category[]>([])
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [budgets, setBudgets] = useState<Budget[]>([])
  const [totalLimit, setTotalLimit] = useState('')
  const [categoryLimitInputs, setCategoryLimitInputs] = useState<
    Record<string, string>
  >({})
  const [fieldErrors, setFieldErrors] = useState<
    Record<string, string | undefined>
  >({})
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saveMessage, setSaveMessage] = useState<string | null>(null)

  const editing = month === currentMonth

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
        const [categoryItems, transactionItems, budgetItems] =
          await Promise.all([
            listCategories(db, uid),
            listTransactions(db, uid),
            listBudgets(db, uid),
          ])

        if (!cancelled) {
          setCategories(categoryItems)
          setTransactions(transactionItems)
          setBudgets(budgetItems)
        }
      } catch {
        if (!cancelled) {
          setLoadError('載入預算資料失敗，請重新整理後再試。')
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

  // 切換月份或資料重讀後，把已儲存的上限帶回輸入欄位。
  useEffect(() => {
    const budget = budgets.find((item) => item.month === month)
    const next: Record<string, string> = {}

    for (const category of categories) {
      const limit = budget?.categoryLimits[category.id]
      next[category.id] = limit ? String(limit) : ''
    }

    setTotalLimit(budget && budget.totalLimit > 0 ? String(budget.totalLimit) : '')
    setCategoryLimitInputs(next)
    setFieldErrors({})
    setSaveError(null)
  }, [budgets, categories, month])

  // 換月份時清掉上一個月份的成功訊息。
  useEffect(() => {
    setSaveMessage(null)
  }, [month])

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user) {
      return
    }

    setSaveError(null)
    setSaveMessage(null)

    const errors: Record<string, string | undefined> = {}
    const total = readLimit(totalLimit)

    if (total === null) {
      errors.total = limitError
    }

    const categoryLimits: Record<string, number> = {}

    for (const category of categories) {
      const limit = readLimit(categoryLimitInputs[category.id] ?? '')

      if (limit === null) {
        errors[category.id] = limitError
      } else if (limit !== undefined) {
        categoryLimits[category.id] = limit
      }
    }

    setFieldErrors(errors)

    if (Object.values(errors).some(Boolean)) {
      return
    }

    setSaving(true)

    try {
      await saveBudget(db, user.uid, month, {
        totalLimit: total ?? 0,
        categoryLimits,
      })
    } catch {
      setSaveError('儲存預算失敗，請稍後再試。')
      return
    } finally {
      setSaving(false)
    }

    setSaveMessage(`已儲存 ${formatMonth(month)} 的預算。`)

    try {
      setBudgets(await listBudgets(db, user.uid))
    } catch {
      setSaveError('預算已儲存，但重新載入失敗，請重新整理頁面。')
    }
  }

  const budget = budgets.find((item) => item.month === month) ?? null
  const spent = spentInMonth(transactions, month)
  const totalOver =
    budget !== null && budget.totalLimit > 0 && spent.total > budget.totalLimit

  return (
    <section aria-labelledby="budgets-title" className="space-y-6">
      <PageHeader
        titleId="budgets-title"
        title="預算"
        description="設定每月支出上限，分整體月總額與類別兩層；超支只提醒，不會阻止你記錄交易。"
      />

      {loadError ? (
        <p role="alert" className="text-sm text-danger">
          {loadError}
        </p>
      ) : null}

      <section
        aria-labelledby="budget-month-title"
        className="rounded-lg border border-border bg-surface p-4 lg:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 id="budget-month-title" className="text-lg font-medium text-fg">
              {formatMonth(month)}
            </h2>
            <p className="mt-1 text-sm text-fg-muted">
              {editing
                ? '當月預算可編輯，儲存後立即套用。'
                : '歷史月份僅供檢視，無法修改。'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() => setMonth((value) => shiftMonth(value, -1))}
            >
              上個月
            </Button>
            <Button
              variant="secondary"
              disabled={editing}
              onClick={() => setMonth((value) => shiftMonth(value, 1))}
            >
              下個月
            </Button>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="budget-status-title"
        className="rounded-lg border border-border bg-surface p-4 lg:p-6"
      >
        <h2 id="budget-status-title" className="text-lg font-medium text-fg">
          支出與上限
        </h2>

        {loading ? (
          <p role="status" className="mt-4 text-sm text-fg-muted">
            載入預算…
          </p>
        ) : (
          <>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-md border border-border bg-surface-raised p-3">
                <dt className="text-sm text-fg-muted">整體上限</dt>
                <dd className="mt-1 text-lg font-medium">
                  {budget && budget.totalLimit > 0 ? (
                    <Amount value={budget.totalLimit} />
                  ) : (
                    <span className="text-fg-muted">未設定</span>
                  )}
                </dd>
              </div>
              <div className="rounded-md border border-border bg-surface-raised p-3">
                <dt className="text-sm text-fg-muted">已支出</dt>
                <dd className="mt-1 text-lg font-medium">
                  <Amount value={spent.total} tone="expense" />
                </dd>
              </div>
              <div className="rounded-md border border-border bg-surface-raised p-3">
                <dt className="text-sm text-fg-muted">剩餘額度</dt>
                <dd className="mt-1 text-lg font-medium">
                  {budget && budget.totalLimit > 0 ? (
                    <Amount value={budget.totalLimit - spent.total} />
                  ) : (
                    <span className="text-fg-muted">未設定</span>
                  )}
                </dd>
              </div>
            </dl>

            {totalOver && budget ? (
              <p
                role="alert"
                className="mt-4 rounded-md border border-warning bg-surface-raised px-3 py-2 text-sm text-warning"
              >
                整體支出超預算{' '}
                <Amount
                  value={spent.total - budget.totalLimit}
                  className="text-warning"
                />
                ，仍可繼續新增交易。
              </p>
            ) : null}

            <h3 className="mt-6 text-sm font-medium text-fg">類別上限</h3>

            {!budget ? (
              <p className="mt-2 text-sm text-fg-muted">
                這個月份還沒有預算紀錄。
              </p>
            ) : (
              <ul
                aria-label="類別預算"
                className="mt-2 divide-y divide-border rounded-md border border-border"
              >
                {categories
                  .filter(
                    (category) =>
                      budget.categoryLimits[category.id] ||
                      (spent.byCategory[category.id] ?? 0) > 0,
                  )
                  .map((category) => {
                    const limit = budget.categoryLimits[category.id] ?? 0
                    const categorySpent = spent.byCategory[category.id] ?? 0
                    const over = limit > 0 && categorySpent > limit

                    return (
                      <li
                        key={category.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-3 py-3 text-sm"
                      >
                        <div>
                          <p className="font-medium text-fg">{category.name}</p>
                          <p className="mt-1 text-xs text-fg-muted">
                            已支出 <Amount value={categorySpent} tone="expense" />
                            {' / '}
                            上限{' '}
                            {limit > 0 ? (
                              <Amount value={limit} />
                            ) : (
                              <span>未設定</span>
                            )}
                          </p>
                        </div>
                        {over ? (
                          <p role="alert" className="text-sm text-warning">
                            {category.name}超預算{' '}
                            <Amount
                              value={categorySpent - limit}
                              className="text-warning"
                            />
                          </p>
                        ) : null}
                      </li>
                    )
                  })}
              </ul>
            )}

            {budget &&
            categories.every(
              (category) =>
                !budget.categoryLimits[category.id] &&
                (spent.byCategory[category.id] ?? 0) === 0,
            ) ? (
              <p className="mt-2 text-sm text-fg-muted">
                還沒有設定任何類別上限。
              </p>
            ) : null}
          </>
        )}
      </section>

      {editing && !loading ? (
        <section
          aria-labelledby="budget-form-title"
          className="rounded-lg border border-border bg-surface p-4 lg:p-6"
        >
          <h2 id="budget-form-title" className="text-lg font-medium text-fg">
            設定{formatMonth(month)}預算
          </h2>
          <p className="mt-1 text-sm text-fg-muted">
            留空表示不設定該項上限；金額為新台幣整數。
          </p>

          <form className="mt-4 space-y-4" onSubmit={handleSave}>
            <div>
              <FormField
                id="budget-total"
                label="月總額上限（新台幣）"
                inputMode="numeric"
                autoComplete="off"
                placeholder="未設定"
                value={totalLimit}
                onChange={(event) => {
                  setTotalLimit(event.target.value)
                  setFieldErrors((current) => ({
                    ...current,
                    total: undefined,
                  }))
                }}
                invalid={Boolean(fieldErrors.total)}
                describedBy={
                  fieldErrors.total ? 'budget-total-error' : undefined
                }
              />
              {fieldErrors.total ? (
                <p
                  id="budget-total-error"
                  role="alert"
                  className="mt-1 text-sm text-danger"
                >
                  {fieldErrors.total}
                </p>
              ) : null}
            </div>

            <fieldset>
              <legend className="block text-sm font-medium text-fg">
                類別上限
              </legend>
              <div className="mt-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {categories.map((category) => {
                  const id = `budget-category-${category.id}`
                  const error = fieldErrors[category.id]

                  return (
                    <div key={category.id}>
                      <FormField
                        id={id}
                        label={`${category.name}上限`}
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder="未設定"
                        value={categoryLimitInputs[category.id] ?? ''}
                        onChange={(event) => {
                          const value = event.target.value
                          setCategoryLimitInputs((current) => ({
                            ...current,
                            [category.id]: value,
                          }))
                          setFieldErrors((current) => ({
                            ...current,
                            [category.id]: undefined,
                          }))
                        }}
                        invalid={Boolean(error)}
                        describedBy={error ? `${id}-error` : undefined}
                      />
                      {error ? (
                        <p
                          id={`${id}-error`}
                          role="alert"
                          className="mt-1 text-sm text-danger"
                        >
                          {error}
                        </p>
                      ) : null}
                    </div>
                  )
                })}
              </div>
            </fieldset>

            {saveError ? (
              <p role="alert" className="text-sm text-danger">
                {saveError}
              </p>
            ) : null}

            {saveMessage ? (
              <p role="status" className="text-sm text-fg">
                {saveMessage}
              </p>
            ) : null}

            <Button type="submit" disabled={saving}>
              {saving ? '儲存中…' : '儲存預算'}
            </Button>
          </form>
        </section>
      ) : null}
    </section>
  )
}

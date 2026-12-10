import { useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '../auth/AuthProvider'
import Amount from '../components/Amount'
import Button from '../components/Button'
import FormField from '../components/FormField'
import PageHeader from '../components/PageHeader'
import {
  createCategory,
  ensureDefaultCategories,
  listCategories,
  type Category,
} from '../lib/categories'
import {
  buildCsvPreview,
  parseCsv,
  suggestCsvMapping,
  type CsvMapping,
  type CsvPreviewRow,
} from '../lib/csv'
import {
  formatMonth,
  formatTransactionDate,
  isTransactionDate,
  monthKey,
  todayInTaipei,
} from '../lib/dates'
import { initializeFirebase } from '../lib/firebase'
import { parseAmountInput } from '../lib/money'
import {
  createTransaction,
  createTransactions,
  deleteTransaction,
  filterTransactions,
  listTransactions,
  MAX_IMPORT_ROWS,
  updateTransaction,
  type Transaction,
  type TransactionDraft,
  type TransactionFilter,
} from '../lib/transactions'

/** 表單狀態：金額保留使用者原始輸入字串，其餘欄位沿用交易草稿。 */
type TransactionForm = Omit<TransactionDraft, 'amount'> & { amount: string }

/** 逐欄位驗證錯誤，讓錯誤標記只掛在真正有問題的欄位上。 */
type FieldErrors = Partial<
  Record<'amount' | 'date' | 'category', string>
>

const emptyFilter: TransactionFilter = {
  from: '',
  to: '',
  categoryId: '',
  keyword: '',
}

/** 下拉選單與 FormField 共用同一組外觀；錯誤時只換邊框色。 */
function selectClass(invalid = false): string {
  return `mt-1 block min-h-11 w-full rounded-md border bg-surface px-3 py-2 text-base text-fg ${
    invalid ? 'border-danger' : 'border-border'
  }`
}

/** CSV 欄位對應表單的欄位順序與顯示名稱。 */
const csvFieldLabels: Array<{ key: keyof CsvMapping; label: string }> = [
  { key: 'date', label: '日期欄位' },
  { key: 'amount', label: '金額欄位' },
  { key: 'type', label: '類型欄位' },
  { key: 'category', label: '類別欄位' },
  { key: 'note', label: '備註欄位' },
]

function emptyForm(): TransactionForm {
  return {
    type: 'expense',
    amount: '',
    date: todayInTaipei(),
    categoryId: '',
    note: '',
  }
}

/** 依交易日期分組，回傳順序沿用查詢結果（日期由新到舊）。 */
function groupByMonth(transactions: Transaction[]) {
  const groups = new Map<string, Transaction[]>()

  for (const transaction of transactions) {
    const key = monthKey(transaction.date)
    const existing = groups.get(key)

    if (existing) {
      existing.push(transaction)
    } else {
      groups.set(key, [transaction])
    }
  }

  return Array.from(groups, ([month, items]) => ({ month, items }))
}

export default function TransactionsPage() {
  const { user } = useAuth()
  const { db } = initializeFirebase()
  const [categories, setCategories] = useState<Category[]>([])
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [categoryName, setCategoryName] = useState('')
  const [categoryError, setCategoryError] = useState<string | null>(null)
  const [form, setForm] = useState<TransactionForm>(emptyForm)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [categorySubmitting, setCategorySubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [filter, setFilter] = useState<TransactionFilter>(emptyFilter)
  const [csvRows, setCsvRows] = useState<string[][]>([])
  const [csvMapping, setCsvMapping] = useState<CsvMapping>({
    date: '',
    amount: '',
    type: '',
    category: '',
    note: '',
  })
  const [csvError, setCsvError] = useState<string | null>(null)
  const [csvMessage, setCsvMessage] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)
  const [loading, setLoading] = useState(true)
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
        const [categoryItems, transactionItems] = await Promise.all([
          listCategories(db, uid),
          listTransactions(db, uid),
        ])
        if (!cancelled) {
          setCategories(categoryItems)
          setTransactions(transactionItems)
        }
      } catch {
        if (!cancelled) {
          setLoadError('載入交易資料失敗，請重新整理後再試。')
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

  useEffect(() => {
    if (form.categoryId || categories.length === 0) {
      return
    }

    setForm((current) => ({ ...current, categoryId: categories[0].id }))
  }, [categories, form.categoryId])

  async function refreshTransactions(uid: string) {
    setTransactions(await listTransactions(db, uid))
  }

  /** 寫入成功後重新載入清單；重讀失敗不可被誤報成寫入失敗。 */
  async function reloadAfterWrite(uid: string) {
    try {
      await refreshTransactions(uid)
    } catch {
      setFormError('變更已儲存，但重新載入清單失敗，請重新整理頁面。')
    }
  }

  function resetForm() {
    setForm(emptyForm())
    setEditingId(null)
    setFormError(null)
    setFieldErrors({})
  }

  function startEdit(transaction: Transaction) {
    setEditingId(transaction.id)
    setForm({
      type: transaction.type,
      amount: String(transaction.amount),
      date: transaction.date,
      categoryId: transaction.categoryId,
      note: transaction.note,
    })
    setFormError(null)
    setFieldErrors({})
    document.getElementById('transaction-amount')?.focus()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user) {
      return
    }

    setFormError(null)

    const amount = parseAmountInput(form.amount)
    const errors: FieldErrors = {}

    if (amount === null) {
      errors.amount = '請輸入大於 0 的整數金額。'
    }

    if (!isTransactionDate(form.date)) {
      errors.date = '請選擇有效的交易日期。'
    }

    if (!form.categoryId) {
      errors.category = '請選擇交易類別。'
    }

    setFieldErrors(errors)

    if (amount === null || Object.keys(errors).length > 0) {
      return
    }

    const draft = {
      type: form.type,
      amount,
      date: form.date,
      categoryId: form.categoryId,
      note: form.note.trim(),
    }

    setSubmitting(true)

    try {
      if (editingId) {
        await updateTransaction(db, user.uid, editingId, draft)
        setEditingId(null)
      } else {
        await createTransaction(db, user.uid, draft)
      }
    } catch {
      setFormError('儲存交易失敗，請稍後再試。')
      return
    } finally {
      setSubmitting(false)
    }

    setForm((current) => ({ ...current, amount: '', note: '' }))
    await reloadAfterWrite(user.uid)
  }

  async function handleDelete(transaction: Transaction) {
    if (!user) {
      return
    }

    if (!window.confirm('確定要刪除這筆交易嗎？刪除後無法復原。')) {
      return
    }

    setFormError(null)

    try {
      await deleteTransaction(db, user.uid, transaction.id)
    } catch {
      setFormError('刪除交易失敗，請稍後再試。')
      return
    }

    if (editingId === transaction.id) {
      resetForm()
    }

    await reloadAfterWrite(user.uid)
  }

  async function handleCategorySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user) {
      return
    }

    setCategoryError(null)
    setCategorySubmitting(true)

    try {
      const result = await createCategory(db, user.uid, categoryName)

      if (!result.ok) {
        setCategoryError(
          result.reason === 'duplicate'
            ? '這個類別名稱已存在，請改用其他名稱。'
            : '請輸入類別名稱。',
        )
        return
      }

      setCategoryName('')
      setCategories(await listCategories(db, user.uid))
    } catch {
      setCategoryError('新增類別失敗，請稍後再試。')
    } finally {
      setCategorySubmitting(false)
    }
  }

  async function handleCsvFile(event: { target: HTMLInputElement }) {
    const file = event.target.files?.[0]
    event.target.value = ''

    if (!file) {
      return
    }

    setCsvError(null)
    setCsvMessage(null)

    try {
      const rows = parseCsv(await file.text())

      if (rows.length < 2) {
        setCsvRows([])
        setCsvError('CSV 至少需要一列表頭與一列資料。')
        return
      }

      setCsvRows(rows)
      setCsvMapping(suggestCsvMapping(rows[0]))
    } catch {
      setCsvRows([])
      setCsvError('讀取 CSV 失敗，請確認檔案是 UTF-8 編碼的 CSV。')
    }
  }

  function resetCsvImport() {
    setCsvRows([])
    setCsvMapping({ date: '', amount: '', type: '', category: '', note: '' })
    setCsvError(null)
  }

  async function handleImport(drafts: TransactionDraft[]) {
    if (!user || drafts.length === 0) {
      return
    }

    setImporting(true)
    setCsvError(null)

    try {
      await createTransactions(db, user.uid, drafts)
    } catch {
      setCsvError('匯入交易失敗，請稍後再試。')
      return
    } finally {
      setImporting(false)
    }

    resetCsvImport()
    setCsvMessage(`已匯入 ${drafts.length} 筆交易。`)

    try {
      await refreshTransactions(user.uid)
    } catch {
      setCsvError('交易已匯入，但重新載入清單失敗，請重新整理頁面。')
    }
  }

  const visibleTransactions = filterTransactions(transactions, categories, filter)
  const groups = groupByMonth(visibleTransactions)
  const filterActive = Object.values(filter).some((value) => value !== '')
  const csvHeaders = csvRows[0] ?? []
  const csvPreview: CsvPreviewRow[] =
    csvRows.length > 0 ? buildCsvPreview(csvRows, csvMapping, categories) : []
  const csvDrafts = csvPreview.flatMap((row) => (row.draft ? [row.draft] : []))
  const csvInvalidCount = csvPreview.length - csvDrafts.length
  const csvOverLimit = csvDrafts.length > MAX_IMPORT_ROWS

  function updateFilter(patch: Partial<TransactionFilter>) {
    setFilter((current) => ({ ...current, ...patch }))
  }

  function clearFilter() {
    setFilter(emptyFilter)
  }

  function nameOf(categoryId: string): string {
    return (
      categories.find((category) => category.id === categoryId)?.name ??
      '未知類別'
    )
  }

  return (
    <section aria-labelledby="transactions-title" className="space-y-6">
      <PageHeader
        titleId="transactions-title"
        title="交易"
        description="記錄支出與收入，金額一律使用新台幣，日期以台灣時間為準。"
      />

      {loadError ? (
        <p role="alert" className="text-sm text-danger">
          {loadError}
        </p>
      ) : null}

      <section
        aria-labelledby="transaction-form-title"
        className="rounded-lg border border-border bg-surface p-4 lg:p-6"
      >
        <h2 id="transaction-form-title" className="text-lg font-medium text-fg">
          {editingId ? '編輯交易' : '新增交易'}
        </h2>
        <p className="mt-1 text-sm text-fg-muted">
          金額為新台幣整數；日期以台灣時間判讀，不會因時區換日。
        </p>

        <form className="mt-4 space-y-4" onSubmit={handleSubmit}>
          <fieldset>
            <legend className="block text-sm font-medium text-fg">類型</legend>
            <div className="mt-1 flex flex-wrap gap-x-6 gap-y-2">
              {(
                [
                  ['expense', '支出'],
                  ['income', '收入'],
                ] as const
              ).map(([value, label]) => (
                <label
                  key={value}
                  className="flex min-h-11 items-center gap-2 text-sm text-fg"
                >
                  <input
                    type="radio"
                    name="transactionType"
                    value={value}
                    checked={form.type === value}
                    onChange={() =>
                      setForm((current) => ({ ...current, type: value }))
                    }
                    className="size-4 accent-primary"
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FormField
                id="transaction-amount"
                label="金額（新台幣）"
                name="amount"
                inputMode="numeric"
                autoComplete="off"
                value={form.amount}
                onChange={(event) => {
                  setForm((current) => ({
                    ...current,
                    amount: event.target.value,
                  }))
                  setFieldErrors((current) => ({
                    ...current,
                    amount: undefined,
                  }))
                }}
                invalid={Boolean(fieldErrors.amount)}
                describedBy={
                  fieldErrors.amount ? 'transaction-amount-error' : undefined
                }
              />
              {fieldErrors.amount ? (
                <p
                  id="transaction-amount-error"
                  role="alert"
                  className="mt-1 text-sm text-danger"
                >
                  {fieldErrors.amount}
                </p>
              ) : null}
            </div>

            <div>
              <FormField
                id="transaction-date"
                label="日期"
                name="date"
                type="date"
                value={form.date}
                onChange={(event) => {
                  setForm((current) => ({
                    ...current,
                    date: event.target.value,
                  }))
                  setFieldErrors((current) => ({ ...current, date: undefined }))
                }}
                invalid={Boolean(fieldErrors.date)}
                describedBy={
                  fieldErrors.date ? 'transaction-date-error' : undefined
                }
              />
              {fieldErrors.date ? (
                <p
                  id="transaction-date-error"
                  role="alert"
                  className="mt-1 text-sm text-danger"
                >
                  {fieldErrors.date}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="transaction-category"
                className="block text-sm font-medium text-fg"
              >
                類別
              </label>
              <select
                id="transaction-category"
                name="categoryId"
                value={form.categoryId}
                aria-invalid={fieldErrors.category ? true : undefined}
                aria-describedby={
                  fieldErrors.category ? 'transaction-category-error' : undefined
                }
                onChange={(event) => {
                  setForm((current) => ({
                    ...current,
                    categoryId: event.target.value,
                  }))
                  setFieldErrors((current) => ({
                    ...current,
                    category: undefined,
                  }))
                }}
                className={selectClass(Boolean(fieldErrors.category))}
              >
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
              {fieldErrors.category ? (
                <p
                  id="transaction-category-error"
                  role="alert"
                  className="mt-1 text-sm text-danger"
                >
                  {fieldErrors.category}
                </p>
              ) : null}
            </div>

            <FormField
              id="transaction-note"
              label="備註"
              name="note"
              autoComplete="off"
              value={form.note}
              onChange={(event) =>
                setForm((current) => ({ ...current, note: event.target.value }))
              }
            />
          </div>

          {formError ? (
            <p id="transaction-error" role="alert" className="text-sm text-danger">
              {formError}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={submitting}>
              {submitting
                ? '儲存中…'
                : editingId
                  ? '儲存變更'
                  : '新增交易'}
            </Button>
            {editingId ? (
              <Button variant="secondary" onClick={resetForm}>
                取消編輯
              </Button>
            ) : null}
          </div>
        </form>
      </section>

      <section
        aria-labelledby="transaction-list-title"
        className="rounded-lg border border-border bg-surface p-4 lg:p-6"
      >
        <div className="flex items-center justify-between gap-4">
          <h2 id="transaction-list-title" className="text-lg font-medium text-fg">
            交易紀錄
          </h2>
          <p className="text-sm text-fg-muted">{visibleTransactions.length} 筆</p>
        </div>

        <div className="mt-4 grid gap-4 rounded-md border border-border bg-surface-raised p-3 sm:grid-cols-2 lg:grid-cols-4">
          <FormField
            id="filter-from"
            label="起始日期"
            type="date"
            value={filter.from}
            onChange={(event) => updateFilter({ from: event.target.value })}
          />

          <FormField
            id="filter-to"
            label="結束日期"
            type="date"
            value={filter.to}
            onChange={(event) => updateFilter({ to: event.target.value })}
          />

          <div>
            <label
              htmlFor="filter-category"
              className="block text-sm font-medium text-fg"
            >
              篩選類別
            </label>
            <select
              id="filter-category"
              value={filter.categoryId}
              onChange={(event) =>
                updateFilter({ categoryId: event.target.value })
              }
              className={selectClass()}
            >
              <option value="">全部類別</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>

          <FormField
            id="filter-keyword"
            label="搜尋備註或類別"
            type="search"
            autoComplete="off"
            value={filter.keyword}
            onChange={(event) => updateFilter({ keyword: event.target.value })}
          />
        </div>

        <div className="mt-2 flex justify-end">
          <Button
            variant="secondary"
            disabled={!filterActive}
            onClick={clearFilter}
          >
            清除篩選
          </Button>
        </div>

        {loading ? (
          <p role="status" className="mt-4 text-sm text-fg-muted">
            載入交易…
          </p>
        ) : loadError ? null : transactions.length === 0 ? (
          <div className="mt-4 rounded-md border border-dashed border-border-strong p-6">
            <p className="text-sm text-fg">還沒有任何交易。</p>
            <p className="mt-1 text-sm text-fg-muted">
              新增第一筆支出或收入後，這裡會依日期列出。
            </p>
            <Button
              variant="secondary"
              className="mt-4"
              onClick={() =>
                document.getElementById('transaction-amount')?.focus()
              }
            >
              新增第一筆交易
            </Button>
          </div>
        ) : visibleTransactions.length === 0 ? (
          <div className="mt-4 rounded-md border border-dashed border-border-strong p-6">
            <p className="text-sm text-fg">沒有符合條件的交易。</p>
            <p className="mt-1 text-sm text-fg-muted">
              試著放寬日期區間、改選其他類別，或清除搜尋關鍵字。
            </p>
            <Button
              variant="secondary"
              className="mt-4"
              onClick={clearFilter}
            >
              清除所有篩選
            </Button>
          </div>
        ) : (
          <div className="mt-4 space-y-6">
            {groups.map((group) => (
              <section
                key={group.month}
                aria-labelledby={`month-${group.month}`}
              >
                <h3
                  id={`month-${group.month}`}
                  className="text-sm font-medium text-fg-muted"
                >
                  {formatMonth(group.month)}
                </h3>
                <ul
                  aria-label={`${formatMonth(group.month)}交易`}
                  className="mt-2 divide-y divide-border rounded-md border border-border"
                >
                  {group.items.map((transaction) => (
                    <li
                      key={transaction.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-3 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-fg">
                          {transaction.note || nameOf(transaction.categoryId)}
                        </p>
                        <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-fg-muted">
                          <span className="ds-amount">
                            {formatTransactionDate(transaction.date)}
                          </span>
                          <span>{nameOf(transaction.categoryId)}</span>
                          <span>
                            {transaction.type === 'income' ? '收入' : '支出'}
                          </span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Amount
                          value={transaction.amount}
                          tone={transaction.type === 'income' ? 'income' : 'expense'}
                        />
                        <Button
                          variant="secondary"
                          onClick={() => startEdit(transaction)}
                        >
                          編輯
                        </Button>
                        <Button
                          variant="ghost"
                          className="text-danger"
                          onClick={() => handleDelete(transaction)}
                        >
                          刪除
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </section>

      <section
        aria-labelledby="csv-section-title"
        className="rounded-lg border border-border bg-surface p-4 lg:p-6"
      >
        <h2 id="csv-section-title" className="text-lg font-medium text-fg">
          CSV 匯入
        </h2>
        <p className="mt-1 text-sm text-fg-muted">
          上傳 CSV、確認欄位對應後先預覽；只有有效列會在確認後寫入。
        </p>

        <div className="mt-4">
          <FormField
            id="csv-file"
            label="CSV 檔案"
            type="file"
            accept=".csv,text/csv"
            onChange={(event) => void handleCsvFile(event)}
          />
        </div>

        {csvError ? (
          <p role="alert" className="mt-2 text-sm text-danger">
            {csvError}
          </p>
        ) : null}

        {csvMessage ? (
          <p role="status" className="mt-2 text-sm text-fg">
            {csvMessage}
          </p>
        ) : null}

        {csvRows.length > 0 ? (
          <>
            <h3 className="mt-6 text-sm font-medium text-fg">欄位對應</h3>
            <div className="mt-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {csvFieldLabels.map(({ key, label }) => (
                <div key={key}>
                  <label
                    htmlFor={`csv-map-${key}`}
                    className="block text-sm font-medium text-fg"
                  >
                    {label}
                  </label>
                  <select
                    id={`csv-map-${key}`}
                    value={csvMapping[key]}
                    onChange={(event) =>
                      setCsvMapping((current) => ({
                        ...current,
                        [key]: event.target.value,
                      }))
                    }
                    className={selectClass()}
                  >
                    <option value="">未指定</option>
                    {csvHeaders.map((header, index) => (
                      <option key={index} value={String(index)}>
                        {header.trim() || `第 ${index + 1} 欄`}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
              <h3 className="text-sm font-medium text-fg">預覽</h3>
              <p className="text-sm text-fg-muted">
                將寫入 {csvDrafts.length} 筆，{csvInvalidCount} 列有錯誤。
              </p>
            </div>

            {csvOverLimit ? (
              <p role="alert" className="mt-2 text-sm text-danger">
                單次最多匯入 {MAX_IMPORT_ROWS} 筆，請拆分檔案後再試。
              </p>
            ) : null}

            <ul
              aria-label="CSV 預覽"
              className="mt-2 divide-y divide-border rounded-md border border-border"
            >
              {csvPreview.map((row) => (
                <li key={row.rowNumber} className="px-3 py-3 text-sm">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="text-fg-muted">
                      第 {row.rowNumber} 列
                    </span>
                    <span className={row.draft ? 'text-fg' : 'text-danger'}>
                      {row.draft ? '有效' : '錯誤'}
                    </span>
                    <span className="min-w-0 break-all text-fg">
                      {row.values.join(' / ')}
                    </span>
                  </div>
                  {row.errors.length > 0 ? (
                    <ul className="mt-1 list-disc pl-5 text-xs text-danger">
                      {row.errors.map((error) => (
                        <li key={error}>{error}</li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>

            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                onClick={() => void handleImport(csvDrafts)}
                disabled={importing || csvOverLimit || csvDrafts.length === 0}
              >
                {importing ? '匯入中…' : '確認匯入'}
              </Button>
              <Button
                variant="secondary"
                onClick={resetCsvImport}
                disabled={importing}
              >
                取消匯入
              </Button>
            </div>
          </>
        ) : null}
      </section>

      <section
        aria-labelledby="category-section-title"
        className="rounded-lg border border-border bg-surface p-4 lg:p-6"
      >
        <h2 id="category-section-title" className="text-lg font-medium text-fg">
          類別
        </h2>
        <p className="mt-1 text-sm text-fg-muted">
          系統會提供預設類別，你也可以新增自己的類別。
        </p>

        <form className="mt-4 space-y-4" onSubmit={handleCategorySubmit}>
          <FormField
            id="category-name"
            label="類別名稱"
            name="categoryName"
            value={categoryName}
            onChange={(event) => setCategoryName(event.target.value)}
            invalid={Boolean(categoryError)}
            describedBy={categoryError ? 'category-error' : undefined}
            autoComplete="off"
          />

          {categoryError ? (
            <p id="category-error" role="alert" className="text-sm text-danger">
              {categoryError}
            </p>
          ) : null}

          <Button type="submit" disabled={categorySubmitting}>
            {categorySubmitting ? '新增中…' : '新增類別'}
          </Button>
        </form>

        <div className="mt-6 flex items-center justify-between gap-4">
          <h3 className="text-sm font-medium text-fg">類別清單</h3>
          <p className="text-sm text-fg-muted">{categories.length} 個</p>
        </div>

        {loading ? (
          <p role="status" className="mt-2 text-sm text-fg-muted">
            載入類別…
          </p>
        ) : loadError ? null : categories.length === 0 ? (
          <p className="mt-2 text-sm text-fg-muted">目前沒有類別。</p>
        ) : (
          <ul
            aria-label="類別清單"
            className="mt-2 divide-y divide-border rounded-md border border-border"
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
      </section>
    </section>
  )
}

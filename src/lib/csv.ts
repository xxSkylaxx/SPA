import { isTransactionDate, type TransactionDate } from './dates'
import { parseAmountInput } from './money'
import type { Category } from './categories'
import type { TransactionDraft, TransactionType } from './transactions'

/** CSV 欄位對應：值為欄位索引字串，空字串代表未指定。 */
export type CsvMapping = {
  date: string
  amount: string
  type: string
  category: string
  note: string
}

export type CsvPreviewRow = {
  /** 解析後的資料列序號（表頭為第 1 列，第一筆資料為第 2 列）。 */
  rowNumber: number
  values: string[]
  draft: TransactionDraft | null
  errors: string[]
}

/** 解析 CSV 文字為列與欄位；支援雙引號包住的逗號與換行。 */
export function parseCsv(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, '')
  const rows: string[][] = []
  let current = ''
  let row: string[] = []
  let inQuotes = false

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index]
    const next = source[index + 1]

    if (inQuotes) {
      if (char === '"' && next === '"') {
        current += '"'
        index += 1
      } else if (char === '"') {
        inQuotes = false
      } else {
        current += char
      }
      continue
    }

    if (char === '"') {
      inQuotes = true
      continue
    }

    if (char === ',') {
      row.push(current)
      current = ''
      continue
    }

    if (char === '\n' || char === '\r') {
      if (char === '\r' && next === '\n') {
        index += 1
      }

      row.push(current)
      if (row.some((cell) => cell.trim() !== '')) {
        rows.push(row)
      }
      row = []
      current = ''
      continue
    }

    current += char
  }

  row.push(current)
  if (row.some((cell) => cell.trim() !== '')) {
    rows.push(row)
  }

  return rows
}

/** 讀取對應欄位；未指定或索引無效時回傳 null，與「欄位是空字串」區隔。 */
function readMapped(
  values: string[],
  mapping: CsvMapping,
  key: keyof CsvMapping,
): string | null {
  if (mapping[key] === '') {
    return null
  }

  const index = Number(mapping[key])

  if (!Number.isInteger(index) || index < 0) {
    return null
  }

  return values[index] ?? ''
}

function parseDate(value: string): TransactionDate | null {
  const normalized = value.trim().replace(/\//g, '-')

  return isTransactionDate(normalized) ? normalized : null
}

function parseType(value: string): TransactionType | null {
  const normalized = value.trim().toLowerCase()

  if (normalized === '支出' || normalized === 'expense') {
    return 'expense'
  }

  if (normalized === '收入' || normalized === 'income') {
    return 'income'
  }

  return null
}

/** 依欄位對應將 CSV 資料列轉成預覽結果；錯誤列保留原因但不產生 draft。 */
export function buildCsvPreview(
  rows: string[][],
  mapping: CsvMapping,
  categories: Category[],
): CsvPreviewRow[] {
  const categoryByName = new Map(
    categories.map((category) => [category.name.trim(), category]),
  )
  const dataRows = rows.slice(1)

  return dataRows.map((values, index) => {
    const errors: string[] = []
    const dateValue = readMapped(values, mapping, 'date')
    const amountValue = readMapped(values, mapping, 'amount')
    const typeValue = readMapped(values, mapping, 'type')
    const categoryValue = readMapped(values, mapping, 'category')
    const note = (readMapped(values, mapping, 'note') ?? '').trim()

    const date = dateValue === null ? null : parseDate(dateValue)
    if (dateValue === null) {
      errors.push('未指定日期欄位')
    } else if (!date) {
      errors.push('日期格式錯誤，請使用 YYYY-MM-DD')
    }

    const amount = amountValue === null ? null : parseAmountInput(amountValue)
    if (amountValue === null) {
      errors.push('未指定金額欄位')
    } else if (amount === null) {
      errors.push('金額必須是大於 0 的整數')
    }

    const type = typeValue === null ? null : parseType(typeValue)
    if (typeValue === null) {
      errors.push('未指定類型欄位')
    } else if (!type) {
      errors.push('類型必須是支出或收入')
    }

    const categoryName = categoryValue?.trim() ?? ''
    const category = categoryByName.get(categoryName)
    if (categoryValue === null) {
      errors.push('未指定類別欄位')
    } else if (!categoryName) {
      errors.push('請提供類別')
    } else if (!category) {
      errors.push(`找不到類別「${categoryName}」`)
    }

    return {
      rowNumber: index + 2,
      values,
      draft:
        date && amount !== null && type && category
          ? {
              type,
              amount,
              date,
              categoryId: category.id,
              note,
            }
          : null,
      errors,
    }
  })
}

/** 建議欄位對應：依表頭名稱猜測常見欄位。 */
export function suggestCsvMapping(headers: string[]): CsvMapping {
  const find = (patterns: string[]) => {
    const index = headers.findIndex((header) => {
      const normalized = header.trim().toLowerCase()
      return patterns.some((pattern) => normalized.includes(pattern))
    })

    return index >= 0 ? String(index) : ''
  }

  return {
    date: find(['日期', 'date']),
    amount: find(['金額', 'amount']),
    type: find(['類型', '收支', 'type']),
    category: find(['類別', 'category']),
    note: find(['備註', 'note', 'memo', '描述']),
  }
}

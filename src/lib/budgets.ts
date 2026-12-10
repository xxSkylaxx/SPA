import {
  collection,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore'
import type { Firestore } from 'firebase/firestore'
import { monthKey } from './dates'
import type { Transaction } from './transactions'

/** 單月預算：整體支出上限與各類別上限（鍵為類別 id）。 */
export type Budget = {
  month: string
  totalLimit: number
  categoryLimits: Record<string, number>
}

/** 儲存預算時可寫入的欄位。 */
export type BudgetDraft = {
  totalLimit: number
  categoryLimits: Record<string, number>
}

function budgetsCollection(db: Firestore, uid: string) {
  return collection(db, 'users', uid, 'budgets')
}

/** 只接受正整數金額；其餘視為未設定。 */
function toLimit(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? Math.round(value)
    : 0
}

function toBudget(month: string, data: Record<string, unknown>): Budget {
  const rawLimits =
    typeof data.categoryLimits === 'object' && data.categoryLimits !== null
      ? (data.categoryLimits as Record<string, unknown>)
      : {}
  const categoryLimits: Record<string, number> = {}

  for (const [categoryId, value] of Object.entries(rawLimits)) {
    const limit = toLimit(value)

    if (limit > 0) {
      categoryLimits[categoryId] = limit
    }
  }

  return { month, totalLimit: toLimit(data.totalLimit), categoryLimits }
}

/** 列出所有已建立的月份預算，依月份由新到舊。 */
export async function listBudgets(
  db: Firestore,
  uid: string,
): Promise<Budget[]> {
  const snapshot = await getDocs(budgetsCollection(db, uid))

  return snapshot.docs
    .map((item) => toBudget(item.id, item.data()))
    .sort((left, right) => right.month.localeCompare(left.month))
}

/** 覆寫指定月份的預算；是否可編輯由介面依「當月」限制。 */
export async function saveBudget(
  db: Firestore,
  uid: string,
  month: string,
  draft: BudgetDraft,
): Promise<void> {
  await setDoc(doc(budgetsCollection(db, uid), month), {
    ...draft,
    updatedAt: serverTimestamp(),
  })
}

/** 統計指定月份的支出總額與各類別支出（只計支出，收入不列入預算）。 */
export function spentInMonth(
  transactions: Transaction[],
  month: string,
): { total: number; byCategory: Record<string, number> } {
  let total = 0
  const byCategory: Record<string, number> = {}

  for (const transaction of transactions) {
    if (
      transaction.type !== 'expense' ||
      monthKey(transaction.date) !== month
    ) {
      continue
    }

    total += transaction.amount
    byCategory[transaction.categoryId] =
      (byCategory[transaction.categoryId] ?? 0) + transaction.amount
  }

  return { total, byCategory }
}

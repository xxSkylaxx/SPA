import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore'
import type { Firestore } from 'firebase/firestore'
import type { Category } from './categories'
import type { TransactionDate } from './dates'

/** 交易類型；金額一律為新台幣。 */
export type TransactionType = 'expense' | 'income'

/** 建立或編輯交易時需要的欄位。 */
export type TransactionDraft = {
  type: TransactionType
  amount: number
  date: TransactionDate
  categoryId: string
  note: string
}

/** 交易資料。僅存在於自己的 users/{uid}/transactions 子樹。 */
export type Transaction = TransactionDraft & {
  id: string
}

function transactionsCollection(db: Firestore, uid: string) {
  return collection(db, 'users', uid, 'transactions')
}

/** 依交易日期由新到舊列出；同一日期內的順序不做額外保證。 */
export async function listTransactions(
  db: Firestore,
  uid: string,
): Promise<Transaction[]> {
  const snapshot = await getDocs(
    query(transactionsCollection(db, uid), orderBy('date', 'desc')),
  )

  return snapshot.docs.map((item) => {
    const data = item.data() as Partial<TransactionDraft>

    return {
      id: item.id,
      type: data.type === 'income' ? 'income' : 'expense',
      amount: typeof data.amount === 'number' ? data.amount : 0,
      date: typeof data.date === 'string' ? data.date : '',
      categoryId: typeof data.categoryId === 'string' ? data.categoryId : '',
      note: typeof data.note === 'string' ? data.note : '',
    }
  })
}

/** 新增一筆交易；日期與金額由呼叫端驗證後傳入。 */
export async function createTransaction(
  db: Firestore,
  uid: string,
  draft: TransactionDraft,
): Promise<void> {
  await addDoc(transactionsCollection(db, uid), {
    ...draft,
    createdAt: serverTimestamp(),
  })
}

/** 更新既有交易，保留原始建立時間。 */
export async function updateTransaction(
  db: Firestore,
  uid: string,
  id: string,
  draft: TransactionDraft,
): Promise<void> {
  await updateDoc(doc(transactionsCollection(db, uid), id), {
    ...draft,
    updatedAt: serverTimestamp(),
  })
}

/** 刪除交易。 */
export async function deleteTransaction(
  db: Firestore,
  uid: string,
  id: string,
): Promise<void> {
  await deleteDoc(doc(transactionsCollection(db, uid), id))
}

/** Firestore 單一批次寫入上限；匯入超過此數量需拆分檔案。 */
export const MAX_IMPORT_ROWS = 500

/**
 * 以單一批次寫入多筆交易，全部成功或全部不寫，避免中途失敗留下半批資料。
 * 只應傳入已通過預覽驗證的資料。
 */
export async function createTransactions(
  db: Firestore,
  uid: string,
  drafts: TransactionDraft[],
): Promise<void> {
  if (drafts.length === 0) {
    return
  }

  if (drafts.length > MAX_IMPORT_ROWS) {
    throw new Error(`單次匯入上限為 ${MAX_IMPORT_ROWS} 筆`)
  }

  const batch = writeBatch(db)

  for (const draft of drafts) {
    batch.set(doc(transactionsCollection(db, uid)), {
      ...draft,
      createdAt: serverTimestamp(),
    })
  }

  await batch.commit()
}

/** 交易查詢條件；空字串代表不限制該條件。 */
export type TransactionFilter = {
  from: TransactionDate | ''
  to: TransactionDate | ''
  categoryId: string
  keyword: string
}

/**
 * 依日期區間、類別與關鍵字（備註或類別名稱）篩選交易；
 * 多個條件同時成立才保留。日期是 `YYYY-MM-DD` 字串，可直接比較先後。
 */
export function filterTransactions(
  transactions: Transaction[],
  categories: Category[],
  filter: TransactionFilter,
): Transaction[] {
  const keyword = filter.keyword.trim().toLocaleLowerCase()
  const categoryNames = new Map(
    categories.map((category) => [category.id, category.name]),
  )

  return transactions.filter((transaction) => {
    if (filter.from && transaction.date < filter.from) {
      return false
    }

    if (filter.to && transaction.date > filter.to) {
      return false
    }

    if (filter.categoryId && transaction.categoryId !== filter.categoryId) {
      return false
    }

    if (!keyword) {
      return true
    }

    const categoryName = categoryNames.get(transaction.categoryId) ?? ''

    return (
      transaction.note.toLocaleLowerCase().includes(keyword) ||
      categoryName.toLocaleLowerCase().includes(keyword)
    )
  })
}

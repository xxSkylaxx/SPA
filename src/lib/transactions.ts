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
} from 'firebase/firestore'
import type { Firestore } from 'firebase/firestore'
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

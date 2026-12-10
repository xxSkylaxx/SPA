import {
  collection,
  doc,
  getDocs,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore'
import type { Firestore } from 'firebase/firestore'

/** 類別資料。僅存在於自己的 users/{uid}/categories 子樹。 */
export type Category = {
  id: string
  name: string
  isDefault: boolean
}

/** 首次使用時提供的預設類別；不會自動新增使用者未建立的類別。 */
export const DEFAULT_CATEGORIES = [
  '餐飲',
  '交通',
  '居住',
  '娛樂',
  '購物',
  '醫療',
  '收入',
  '其他',
] as const

function categoriesCollection(db: Firestore, uid: string) {
  return collection(db, 'users', uid, 'categories')
}

function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ')
}

function categoryId(name: string): string {
  // 用名稱產生穩定 id，讓同名類別自然被擋下，也避免重複建立預設類別。
  return encodeURIComponent(normalizeName(name))
}

/** 文件缺少 name 欄位時，盡量還原可讀名稱；無法解碼就直接顯示 id。 */
function fallbackCategoryName(id: string): string {
  try {
    return decodeURIComponent(id)
  } catch {
    return id
  }
}

export async function listCategories(
  db: Firestore,
  uid: string,
): Promise<Category[]> {
  const snapshot = await getDocs(
    query(categoriesCollection(db, uid), orderBy('createdAt', 'asc')),
  )

  const items = snapshot.docs.map((item) => {
    const data = item.data() as { name?: string; isDefault?: boolean }
    return {
      id: item.id,
      name: data.name ?? fallbackCategoryName(item.id),
      isDefault: data.isDefault === true,
    }
  })

  // 預設類別同批寫入，createdAt 相同而排序不穩；改用固定清單順序，
  // 自訂類別則維持 createdAt 的建立順序排在後面。
  return items.sort(
    (left, right) => defaultOrder(left) - defaultOrder(right),
  )
}

/** 預設類別在固定清單中的位置；自訂類別一律排在預設類別之後。 */
function defaultOrder(category: Category): number {
  if (!category.isDefault) {
    return DEFAULT_CATEGORIES.length
  }

  const index = DEFAULT_CATEGORIES.findIndex((name) => name === category.name)

  return index === -1 ? DEFAULT_CATEGORIES.length : index
}

/** 確保預設類別存在；只補缺少的預設項，不建立其他類別。 */
export async function ensureDefaultCategories(
  db: Firestore,
  uid: string,
): Promise<void> {
  const existing = await getDocs(categoriesCollection(db, uid))
  const existingIds = new Set(existing.docs.map((item) => item.id))
  const missing = DEFAULT_CATEGORIES.filter(
    (name) => !existingIds.has(categoryId(name)),
  )

  if (missing.length === 0) {
    return
  }

  const batch = writeBatch(db)
  const createdAt = serverTimestamp()

  for (const name of missing) {
    batch.set(doc(categoriesCollection(db, uid), categoryId(name)), {
      name,
      isDefault: true,
      createdAt,
    })
  }

  await batch.commit()
}

export type CreateCategoryResult =
  | { ok: true }
  | { ok: false; reason: 'empty' | 'duplicate' }

/** 新增自訂類別；同名（含空白差異）視為重複。 */
export async function createCategory(
  db: Firestore,
  uid: string,
  name: string,
): Promise<CreateCategoryResult> {
  const normalized = normalizeName(name)

  if (!normalized) {
    return { ok: false, reason: 'empty' }
  }

  const ref = doc(categoriesCollection(db, uid), categoryId(normalized))

  return runTransaction(db, async (tx) => {
    const current = await tx.get(ref)

    if (current.exists()) {
      return { ok: false, reason: 'duplicate' }
    }

    tx.set(ref, {
      name: normalized,
      isDefault: false,
      createdAt: serverTimestamp(),
    })

    return { ok: true }
  })
}

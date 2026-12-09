import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import type { FieldValue, Firestore } from 'firebase/firestore'
import type { User } from 'firebase/auth'

/**
 * 使用者根文件。家戶欄位先保留，未來才啟用共享行為。
 */
export type UserProfile = {
  email: string | null
  householdId: string | null
  householdRole: 'owner' | 'member' | null
  createdAt: FieldValue
}

export function userDocRef(db: Firestore, uid: string) {
  return doc(db, 'users', uid)
}

/**
 * 首次登入時建立使用者根文件；已存在則不覆寫。
 * 所有欄位都寫在自己的 `users/{uid}` 子樹，符合資料邊界規則。
 */
export async function ensureUserProfile(
  db: Firestore,
  user: User,
): Promise<void> {
  const ref = userDocRef(db, user.uid)
  const snapshot = await getDoc(ref)

  if (snapshot.exists()) {
    return
  }

  const profile: UserProfile = {
    email: user.email,
    householdId: null,
    householdRole: null,
    createdAt: serverTimestamp(),
  }

  await setDoc(ref, profile)
}

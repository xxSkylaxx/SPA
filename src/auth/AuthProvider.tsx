import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth'
import { initializeFirebase } from '../lib/firebase'
import { ensureUserProfile } from '../lib/userProfile'

type AuthContextValue = {
  user: User | null
  loading: boolean
  profileError: string | null
  signIn(email: string, password: string): Promise<void>
  signUp(email: string, password: string): Promise<void>
  signOut(): Promise<void>
  sendPasswordReset(email: string): Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

/**
 * 認證狀態的單一來源。登入或註冊後先確保 `users/{uid}` 存在，
 * 再放行進入受保護頁面，避免畫面先出現但資料還沒寫入。
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const { auth, db } = initializeFirebase()
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [profileError, setProfileError] = useState<string | null>(null)
  const readyUidRef = useRef<string | null>(null)

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      if (!nextUser) {
        readyUidRef.current = null
        setUser(null)
        setLoading(false)
        return
      }

      if (readyUidRef.current === nextUser.uid) {
        setUser(nextUser)
        setLoading(false)
        return
      }

      setLoading(true)
      setProfileError(null)

      void nextUser
        .getIdToken()
        .then(() => ensureUserProfile(db, nextUser))
        .then(() => {
          readyUidRef.current = nextUser.uid
          setUser(nextUser)
        })
        .catch((error: unknown) => {
          console.error('建立使用者資料失敗', error)
          readyUidRef.current = null
          setUser(null)
          setProfileError('無法建立使用者資料，請稍後再試。')
          void firebaseSignOut(auth)
        })
        .finally(() => {
          setLoading(false)
        })
    })

    return unsubscribe
  }, [auth, db])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      profileError,
      async signIn(email, password) {
        await signInWithEmailAndPassword(auth, email, password)
      },
      async signUp(email, password) {
        await createUserWithEmailAndPassword(auth, email, password)
      },
      async signOut() {
        await firebaseSignOut(auth)
      },
      async sendPasswordReset(email) {
        await sendPasswordResetEmail(auth, email)
      },
    }),
    [auth, loading, profileError, user],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth 必須在 AuthProvider 內使用')
  }

  return context
}

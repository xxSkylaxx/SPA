import { initializeApp, type FirebaseApp } from 'firebase/app'
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth'
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore'

/** 初始化後的 Firebase 服務集合。 */
export interface FirebaseServices {
  app: FirebaseApp
  auth: Auth
  db: Firestore
}

let services: FirebaseServices | undefined

/** 將環境字串解析成布林值；只有明確的 true 才啟用。 */
function isFlagEnabled(value: string | undefined): boolean {
  return value?.trim().toLowerCase() === 'true'
}

type EmulatorEnvKey =
  | 'VITE_FIREBASE_AUTH_EMULATOR_URL'
  | 'VITE_FIREBASE_FIRESTORE_EMULATOR_HOST'
  | 'VITE_FIREBASE_FIRESTORE_EMULATOR_PORT'

/** 讀取模擬器設定，缺少時給出可操作的錯誤訊息。 */
function requiredEmulatorEnv(name: EmulatorEnvKey): string {
  const value = import.meta.env[name]?.trim()

  if (!value) {
    throw new Error(`缺少模擬器設定：${name}。請參考 .env.example 更新 .env.local。`)
  }

  return value
}

/**
 * 初始化 Firebase 並依環境設定連上模擬器。
 * 應用程式啟動時呼叫一次；重複呼叫會回傳同一個實例。
 */
export function initializeFirebase(): FirebaseServices {
  if (services) {
    return services
  }

  const useEmulators = isFlagEnabled(import.meta.env.VITE_USE_EMULATORS)

  /**
   * Firebase 設定一律來自環境變數（.env.local）。
   * 這裡只讀取，不存放任何金鑰或專案設定字面值。
   * 連上模擬器時改用模擬器專案 id，讓 Auth 與 Firestore 落在同一個示範專案。
   */
  const firebaseConfig = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: useEmulators
      ? import.meta.env.VITE_FIREBASE_EMULATOR_PROJECT_ID?.trim() ||
        import.meta.env.VITE_FIREBASE_PROJECT_ID
      : import.meta.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
  }

  const missingKeys = Object.entries(firebaseConfig)
    .filter(([, value]) => !value)
    .map(([key]) => key)

  if (missingKeys.length > 0) {
    throw new Error(
      `缺少 Firebase 設定：${missingKeys.join('、')}。請參考 .env.example 建立 .env.local。`,
    )
  }

  const app = initializeApp(firebaseConfig)
  const auth = getAuth(app)
  const db = getFirestore(app)

  if (useEmulators) {
    const guard = globalThis as typeof globalThis & {
      __spaEmulatorsConnected?: boolean
    }

    if (!guard.__spaEmulatorsConnected) {
      const firestorePort = Number(
        requiredEmulatorEnv('VITE_FIREBASE_FIRESTORE_EMULATOR_PORT'),
      )

      if (!Number.isInteger(firestorePort) || firestorePort <= 0) {
        throw new Error(
          'VITE_FIREBASE_FIRESTORE_EMULATOR_PORT 必須是正整數。',
        )
      }

      connectAuthEmulator(
        auth,
        requiredEmulatorEnv('VITE_FIREBASE_AUTH_EMULATOR_URL'),
        { disableWarnings: true },
      )
      connectFirestoreEmulator(
        db,
        requiredEmulatorEnv('VITE_FIREBASE_FIRESTORE_EMULATOR_HOST'),
        firestorePort,
      )

      // Vite 熱更新可能重新執行本模組，用全域旗標避免重複連線。
      guard.__spaEmulatorsConnected = true
    }
  }

  services = { app, auth, db }

  return services
}

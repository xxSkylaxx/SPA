import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

/** 讀取 .env.local，讓 E2E 直接對模擬器驗證資料邊界規則。 */
function readEnvLocal(): Record<string, string> {
  const filePath = resolve(process.cwd(), '.env.local')

  if (!existsSync(filePath)) {
    return {}
  }

  const result: Record<string, string> = {}

  for (const rawLine of readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim()

    if (!line || line.startsWith('#')) {
      continue
    }

    const separator = line.indexOf('=')

    if (separator === -1) {
      continue
    }

    const key = line.slice(0, separator).trim()
    let value = line.slice(separator + 1).trim()

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }

    result[key] = value
  }

  return result
}

const fileEnv = readEnvLocal()

function readValue(name: string, fallback: string): string {
  return process.env[name] ?? fileEnv[name] ?? fallback
}

const projectId = readValue('VITE_FIREBASE_EMULATOR_PROJECT_ID', 'demo-spa')
const authBaseUrl = readValue(
  'VITE_FIREBASE_AUTH_EMULATOR_URL',
  'http://127.0.0.1:9099',
).replace(/\/$/, '')
const firestoreHost = readValue(
  'VITE_FIREBASE_FIRESTORE_EMULATOR_HOST',
  '127.0.0.1',
)
const firestorePort = readValue('VITE_FIREBASE_FIRESTORE_EMULATOR_PORT', '8080')
const apiKey = readValue('VITE_FIREBASE_API_KEY', '')

if (!apiKey) {
  throw new Error('缺少 VITE_FIREBASE_API_KEY，請先在 .env.local 設定。')
}

const firestoreBaseUrl = `http://${firestoreHost}:${firestorePort}`

export type EmulatorSession = {
  uid: string
  idToken: string
}

/** 以模擬器 Auth REST 取得帳號的 uid 與 ID token。 */
export async function signInWithEmulator(
  email: string,
  password: string,
): Promise<EmulatorSession> {
  const response = await fetch(
    `${authBaseUrl}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    },
  )

  if (!response.ok) {
    throw new Error(`模擬器登入失敗：${response.status} ${await response.text()}`)
  }

  const data = (await response.json()) as { localId: string; idToken: string }

  return { uid: data.localId, idToken: data.idToken }
}

function userDocUrl(uid: string): string {
  return `${firestoreBaseUrl}/v1/projects/${projectId}/databases/(default)/documents/users/${uid}`
}

/** 以指定 token（可為空）讀取使用者根文件。 */
export function readUserDoc(
  token: string | null,
  uid: string,
): Promise<Response> {
  return fetch(userDocUrl(uid), {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  })
}

/** 以指定 token 嘗試改寫使用者根文件。 */
export function writeUserDoc(
  token: string | null,
  uid: string,
): Promise<Response> {
  return fetch(`${userDocUrl(uid)}?updateMask.fieldPaths=hackedByTest`, {
    method: 'PATCH',
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({
      fields: { hackedByTest: { booleanValue: true } },
    }),
  })
}

/** 讀取使用者子集合文件（例如 categories）。無權限或不存在時回傳 null。 */
export async function readUserSubcollection(
  token: string | null,
  uid: string,
  collection: string,
): Promise<Array<Record<string, unknown>> | null> {
  const response = await fetch(`${userDocUrl(uid)}/${collection}`, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  })

  if (response.status === 403 || response.status === 401) {
    return null
  }

  if (!response.ok) {
    throw new Error(`讀取子集合失敗：${response.status} ${await response.text()}`)
  }

  const data = (await response.json()) as {
    documents?: Array<Record<string, unknown>>
  }

  return data.documents ?? []
}

/** 以指定 token 嘗試寫入使用者子集合中的文件，回傳 HTTP 狀態供權限斷言使用。 */
export function writeUserSubcollectionDoc(
  token: string | null,
  uid: string,
  collection: string,
  docId: string,
  fields: Record<string, unknown>,
): Promise<Response> {
  return fetch(`${userDocUrl(uid)}/${collection}/${docId}`, {
    method: 'PATCH',
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ fields }),
  })
}

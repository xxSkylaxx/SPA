import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const envFilePath = resolve(projectRoot, '.env.local')

/** 讀取 .env.local，讓 npm 腳本也能取得 Firebase 專案設定。 */
function loadEnvFile(path) {
  if (!existsSync(path)) {
    return
  }

  const content = readFileSync(path, 'utf8')

  for (const rawLine of content.split(/\r?\n/)) {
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

    if (!(key in process.env)) {
      process.env[key] = value
    }
  }
}

loadEnvFile(envFilePath)

const args = process.argv.slice(2)
let target = 'production'
const targetIndex = args.indexOf('--target')

if (targetIndex >= 0) {
  target = args[targetIndex + 1]
  args.splice(targetIndex, 2)
}

const projectEnv =
  target === 'emulator'
    ? 'VITE_FIREBASE_EMULATOR_PROJECT_ID'
    : 'VITE_FIREBASE_PROJECT_ID'
const projectId = process.env[projectEnv]

if (!projectId) {
  console.error(
    `缺少 ${projectEnv}。請參考 .env.example 更新 .env.local。`,
  )
  process.exit(1)
}

const firebaseBin = resolve(
  projectRoot,
  'node_modules/firebase-tools/lib/bin/firebase.js',
)

const result = spawnSync(
  process.execPath,
  [firebaseBin, '--project', projectId, ...args],
  { cwd: projectRoot, stdio: 'inherit' },
)

if (result.error) {
  console.error(`無法啟動 Firebase CLI：${result.error.message}`)
  process.exit(1)
}

process.exit(result.status ?? 1)

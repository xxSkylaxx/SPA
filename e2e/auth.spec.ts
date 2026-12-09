import { expect, test } from '@playwright/test'
import { readUserDoc, signInWithEmulator, writeUserDoc } from './support/emulator'
import {
  expectDashboard,
  registerViaUi,
  signOutViaUi,
  submitSignIn,
} from './support/session'

test('註冊後進入儀表板，並建立自己的使用者文件', async ({ page }) => {
  const credentials = await registerViaUi(page)

  await expectDashboard(page)

  const session = await signInWithEmulator(
    credentials.email,
    credentials.password,
  )
  const response = await readUserDoc(session.idToken, session.uid)

  // 自己的資料邊界可讀；欄位內容屬資料模型契約，不在 UI 測試斷言。
  expect(response.status).toBe(200)
})

test('登出後再存取應用會被導向登入頁', async ({ page }) => {
  await registerViaUi(page)
  await signOutViaUi(page)

  await page.goto('/dashboard')

  await expect(page.getByRole('heading', { level: 1, name: '登入' })).toBeVisible()
  await expect(page).toHaveURL(/\/login$/)
})

test('未登入開 /dashboard 會導向登入頁，登入後回到 /dashboard', async ({
  page,
}) => {
  const credentials = await registerViaUi(page)
  await signOutViaUi(page)

  await page.goto('/dashboard')
  await expect(page).toHaveURL(/\/login$/)

  await submitSignIn(page, credentials)

  await expectDashboard(page)
})

test('忘記密碼可送出重設請求並顯示結果', async ({ page }) => {
  const credentials = await registerViaUi(page)
  await signOutViaUi(page)

  await page.getByRole('button', { name: '忘記密碼？' }).click()
  await expect(
    page.getByRole('heading', { level: 1, name: '重設密碼' }),
  ).toBeVisible()

  await page.getByLabel('電子郵件').fill(credentials.email)
  await page.getByRole('button', { name: '寄送重設信' }).click()

  await expect(page.getByRole('status')).toContainText('已寄出')
})

test('第二個帳號讀寫第一個帳號資料會被拒絕，未驗證請求也被拒絕', async ({
  page,
}) => {
  const first = await registerViaUi(page)
  const firstSession = await signInWithEmulator(first.email, first.password)

  const ownRead = await readUserDoc(firstSession.idToken, firstSession.uid)
  expect(ownRead.status).toBe(200)

  await signOutViaUi(page)

  const second = await registerViaUi(page)
  const secondSession = await signInWithEmulator(second.email, second.password)

  const secondOwnRead = await readUserDoc(
    secondSession.idToken,
    secondSession.uid,
  )
  expect(secondOwnRead.status).toBe(200)

  const otherRead = await readUserDoc(
    secondSession.idToken,
    firstSession.uid,
  )
  expect(otherRead.status).toBe(403)

  const otherWrite = await writeUserDoc(
    secondSession.idToken,
    firstSession.uid,
  )
  expect(otherWrite.status).toBe(403)

  const anonymousRead = await readUserDoc(null, firstSession.uid)
  expect([401, 403]).toContain(anonymousRead.status)
})

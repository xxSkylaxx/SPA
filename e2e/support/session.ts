import { expect, type Page } from '@playwright/test'

export type TestCredentials = {
  email: string
  password: string
}

const defaultPassword = 'Passw0rd!'

export function uniqueEmail(prefix = 'e2e'): string {
  const suffix = Math.random().toString(36).slice(2, 8)

  return `${prefix}-${Date.now()}-${suffix}@example.com`
}

export async function expectDashboard(page: Page): Promise<void> {
  // 首次註冊要等 Firestore 完成連線與寫入使用者文件，給比預設值更寬裕的時間。
  await expect(
    page.getByRole('heading', { level: 1, name: '儀表板' }),
  ).toBeVisible({ timeout: 15_000 })
  await expect(page).toHaveURL(/\/dashboard$/)
}

/**
 * 開啟登入頁並清掉先前的導向來源。
 * 直接 goto('/login') 會保留 history state，登入後又回到登出前的頁面；
 * 先到 /dashboard 讓未登入狀態重新導向，登入後就會回到儀表板。
 */
async function openFreshLogin(page: Page): Promise<void> {
  await page.goto('/dashboard')
}

/** 以介面註冊新帳號，成功後停在儀表板。 */
export async function registerViaUi(
  page: Page,
  credentials: TestCredentials = {
    email: uniqueEmail(),
    password: defaultPassword,
  },
): Promise<TestCredentials> {
  await openFreshLogin(page)
  await page.getByRole('button', { name: '註冊新帳號' }).click()
  await page.getByLabel('電子郵件').fill(credentials.email)
  await page.getByLabel('密碼').fill(credentials.password)
  await page.getByRole('button', { name: '建立帳號' }).click()

  await expectDashboard(page)

  return credentials
}

/** 在目前已在登入頁的前提下填表並送出登入。 */
export async function submitSignIn(
  page: Page,
  credentials: TestCredentials,
): Promise<void> {
  await page.getByLabel('電子郵件').fill(credentials.email)
  await page.getByLabel('密碼').fill(credentials.password)
  await page.getByRole('button', { name: '登入', exact: true }).click()
}

/** 開啟登入頁並登入，成功後停在儀表板。 */
export async function signInViaUi(
  page: Page,
  credentials: TestCredentials,
): Promise<void> {
  await openFreshLogin(page)
  await submitSignIn(page, credentials)

  await expectDashboard(page)
}

/** 從應用外殼登出，成功後停在登入頁。 */
export async function signOutViaUi(page: Page): Promise<void> {
  await page.getByRole('button', { name: '登出' }).click()
  await expect(page.getByRole('heading', { level: 1, name: '登入' })).toBeVisible()
  await expect(page).toHaveURL(/\/login$/)
}

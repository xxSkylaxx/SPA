import { expect, test, type Page } from '@playwright/test'

async function expectDashboard(page: Page) {
  await expect(page.getByRole('heading', { level: 1, name: '儀表板' })).toBeVisible()
  await expect(page).toHaveURL(/\/dashboard$/)
}

test('dev 搭配模擬器可開啟登入與儀表板外殼', async ({ page }) => {
  await page.goto('/login')

  await expect(page.getByRole('heading', { level: 1, name: '登入' })).toBeVisible()

  await page.goto('/dashboard')

  await expectDashboard(page)
})

test('直接開啟儀表板深層連結會載入應用', async ({ page }) => {
  const response = await page.goto('/dashboard')

  expect(response?.status()).toBe(200)
  await expectDashboard(page)
})

test('重新整理深層連結仍停在原頁面', async ({ page }) => {
  await page.goto('/dashboard')

  await page.reload()

  await expectDashboard(page)
})

test('登入頁可直接開啟並能導覽回儀表板', async ({ page }) => {
  await page.goto('/login')

  await expect(page.getByRole('heading', { level: 1, name: '登入' })).toBeVisible()

  await page.getByRole('link', { name: '個人財務' }).click()

  await expectDashboard(page)
})

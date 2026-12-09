import { expect, test } from '@playwright/test'
import { expectDashboard, registerViaUi } from './support/session'

test('未登入時可開啟登入頁，儀表板會被導向登入頁', async ({ page }) => {
  await page.goto('/login')

  await expect(page.getByRole('heading', { level: 1, name: '登入' })).toBeVisible()

  await page.goto('/dashboard')

  await expect(page.getByRole('heading', { level: 1, name: '登入' })).toBeVisible()
  await expect(page).toHaveURL(/\/login$/)
})

test('登入後可直接開啟儀表板深層連結', async ({ page }) => {
  await registerViaUi(page)

  const response = await page.goto('/dashboard')

  expect(response?.status()).toBe(200)
  await expectDashboard(page)
})

test('重新整理深層連結仍停在原頁面', async ({ page }) => {
  await registerViaUi(page)
  await page.goto('/dashboard')

  await page.reload()

  await expectDashboard(page)
})

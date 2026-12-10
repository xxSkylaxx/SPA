import { expect, test } from '@playwright/test'
import { registerViaUi } from './support/session'
import { addTransaction } from './support/transactions'

test('可依日期區間篩選交易，且區間端點包含在內', async ({ page }) => {
  await registerViaUi(page)
  await page.goto('/transactions')

  await addTransaction(page, {
    type: '支出',
    amount: '100',
    date: '2026-01-15',
    category: '餐飲',
    note: '一月早餐',
  })
  await addTransaction(page, {
    type: '支出',
    amount: '200',
    date: '2026-02-10',
    category: '交通',
    note: '二月捷運',
  })
  await addTransaction(page, {
    type: '支出',
    amount: '300',
    date: '2026-03-05',
    category: '購物',
    note: '三月衣服',
  })

  const january = page.getByRole('list', { name: '2026 年 1 月交易' })
  const february = page.getByRole('list', { name: '2026 年 2 月交易' })
  const march = page.getByRole('list', { name: '2026 年 3 月交易' })
  await expect(january.getByRole('listitem')).toHaveCount(1)
  await expect(february.getByRole('listitem')).toHaveCount(1)
  await expect(march.getByRole('listitem')).toHaveCount(1)

  await page.getByLabel('起始日期').fill('2026-02-01')
  await page.getByLabel('結束日期').fill('2026-02-28')

  await expect(february.getByRole('listitem')).toHaveCount(1)
  await expect(january).toHaveCount(0)
  await expect(march).toHaveCount(0)

  // 端點當天也要算在區間內。
  await page.getByLabel('起始日期').fill('2026-02-10')
  await page.getByLabel('結束日期').fill('2026-02-10')

  await expect(february.getByRole('listitem')).toHaveCount(1)
  await expect(february).toContainText('2026/02/10')
})

test('類別、關鍵字與日期條件可同時套用', async ({ page }) => {
  await registerViaUi(page)
  await page.goto('/transactions')

  await addTransaction(page, {
    type: '支出',
    amount: '100',
    date: '2026-05-01',
    category: '餐飲',
    note: '午餐',
  })
  await addTransaction(page, {
    type: '支出',
    amount: '200',
    date: '2026-05-02',
    category: '交通',
    note: '午餐券',
  })
  await addTransaction(page, {
    type: '支出',
    amount: '300',
    date: '2026-05-03',
    category: '餐飲',
    note: '晚餐',
  })
  await addTransaction(page, {
    type: '支出',
    amount: '400',
    date: '2026-06-01',
    category: '餐飲',
    note: '六月午餐',
  })

  const may = page.getByRole('list', { name: '2026 年 5 月交易' })
  const june = page.getByRole('list', { name: '2026 年 6 月交易' })
  await expect(may.getByRole('listitem')).toHaveCount(3)

  await page.getByLabel('篩選類別').selectOption({ label: '餐飲' })
  await expect(may.getByRole('listitem')).toHaveCount(2)
  await expect(page.getByText('午餐券')).toHaveCount(0)

  await page.getByLabel('搜尋備註或類別').fill('午餐')
  await expect(may.getByRole('listitem')).toHaveCount(1)
  await expect(may).toContainText('午餐')
  await expect(june.getByRole('listitem')).toHaveCount(1)
  await expect(page.getByText('晚餐')).toHaveCount(0)

  await page.getByLabel('起始日期').fill('2026-05-01')
  await page.getByLabel('結束日期').fill('2026-05-31')
  await expect(june).toHaveCount(0)
  await expect(may.getByRole('listitem')).toHaveCount(1)

  // 搜尋也會比對類別名稱，而非只比對備註。
  await page.getByRole('button', { name: '清除篩選' }).click()
  await expect(may.getByRole('listitem')).toHaveCount(3)

  await page.getByLabel('搜尋備註或類別').fill('交通')
  await expect(may.getByRole('listitem')).toHaveCount(1)
  await expect(may).toContainText('午餐券')
  await expect(page.getByText('晚餐')).toHaveCount(0)
})

test('沒有符合條件時顯示空狀態，而不是空白畫面', async ({ page }) => {
  await registerViaUi(page)
  await page.goto('/transactions')

  await addTransaction(page, {
    type: '支出',
    amount: '100',
    date: '2026-07-01',
    category: '餐飲',
    note: '七月午餐',
  })

  await page.getByLabel('搜尋備註或類別').fill('不存在的關鍵字')

  await expect(page.getByText('沒有符合條件的交易。')).toBeVisible()
  await expect(page.getByText('0 筆')).toBeVisible()
  await expect(page.getByText('還沒有任何交易。')).toHaveCount(0)

  await page.getByRole('button', { name: '清除所有篩選' }).click()

  await expect(
    page.getByRole('list', { name: '2026 年 7 月交易' }),
  ).toBeVisible()
  await expect(page.getByText('沒有符合條件的交易。')).toHaveCount(0)
})

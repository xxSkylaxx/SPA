import { expect, test } from '@playwright/test'
import {
  formatMonth,
  monthKey,
  shiftMonth,
  todayInTaipei,
} from '../src/lib/dates'
import {
  readUserSubcollection,
  signInWithEmulator,
  writeUserSubcollectionDoc,
} from './support/emulator'
import { registerViaUi, signOutViaUi } from './support/session'
import { addTransaction } from './support/transactions'

test('可設定當月總額與類別上限，超支後顯示警告且仍能新增交易', async ({
  page,
}) => {
  await registerViaUi(page)
  const today = todayInTaipei()
  const month = monthKey(today)

  await page.goto('/transactions')
  await addTransaction(page, {
    type: '支出',
    amount: '600',
    date: today,
    category: '餐飲',
    note: '晚餐',
  })
  await expect(page.getByText('晚餐')).toBeVisible()

  await page.goto('/budgets')
  await expect(page.getByRole('heading', { level: 1, name: '預算' })).toBeVisible()
  await expect(page.getByRole('heading', { name: formatMonth(month) })).toBeVisible()
  await expect(page.getByText('當月預算可編輯，儲存後立即套用。')).toBeVisible()

  await page.getByLabel('月總額上限（新台幣）').fill('500')
  await page.getByLabel('餐飲上限').fill('300')
  await page.getByRole('button', { name: '儲存預算' }).click()

  await expect(page.getByText(`已儲存 ${formatMonth(month)} 的預算。`)).toBeVisible()

  // 整體與類別都超支：文字警告需同時出現，且金額指出超出的差額。
  const totalAlert = page.getByRole('alert').filter({ hasText: '整體支出超預算' })
  await expect(totalAlert).toContainText('NT$100')
  const categoryAlert = page.getByRole('alert').filter({ hasText: '餐飲超預算' })
  await expect(categoryAlert).toContainText('NT$300')

  // 重新載入後設定仍在。
  await page.reload()
  await expect(page.getByLabel('月總額上限（新台幣）')).toHaveValue('500')
  await expect(page.getByLabel('餐飲上限')).toHaveValue('300')

  // 超支不阻擋交易：回到交易頁新增一筆，再回預算頁確認支出與警告已更新。
  await page.goto('/transactions')
  await addTransaction(page, {
    type: '支出',
    amount: '100',
    date: today,
    category: '餐飲',
    note: '宵夜',
  })
  await expect(page.getByText('宵夜')).toBeVisible()

  await page.goto('/budgets')
  await expect(
    page.getByRole('alert').filter({ hasText: '整體支出超預算' }),
  ).toContainText('NT$200')
  await expect(
    page.getByRole('alert').filter({ hasText: '餐飲超預算' }),
  ).toContainText('NT$400')
})

test('歷史月份可查看預算，但只有當月可編輯', async ({ page }) => {
  const credentials = await registerViaUi(page)
  const pastMonth = shiftMonth(monthKey(todayInTaipei()), -1)
  const session = await signInWithEmulator(credentials.email, credentials.password)

  // 以模擬器 REST 預先寫入上個月的預算，模擬歷史資料。
  const seed = await writeUserSubcollectionDoc(
    session.idToken,
    session.uid,
    'budgets',
    pastMonth,
    {
      totalLimit: { integerValue: '5000' },
      categoryLimits: {
        mapValue: {
          fields: {
            [encodeURIComponent('餐飲')]: { integerValue: '1000' },
          },
        },
      },
    },
  )
  expect(seed.ok).toBeTruthy()

  await page.goto('/budgets')
  await page.getByRole('button', { name: '上個月' }).click()

  await expect(
    page.getByRole('heading', { name: formatMonth(pastMonth) }),
  ).toBeVisible()
  await expect(page.getByText('歷史月份僅供檢視，無法修改。')).toBeVisible()
  await expect(page.getByText('NT$5,000').first()).toBeVisible()
  await expect(page.getByRole('list', { name: '類別預算' })).toContainText('餐飲')
  await expect(page.getByRole('list', { name: '類別預算' })).toContainText('NT$1,000')

  // 歷史月份沒有輸入欄位與儲存按鈕。
  await expect(page.getByLabel('月總額上限（新台幣）')).toHaveCount(0)
  await expect(page.getByRole('button', { name: '儲存預算' })).toHaveCount(0)

  // 回到當月即可編輯。
  await page.getByRole('button', { name: '下個月' }).click()
  await expect(page.getByRole('button', { name: '儲存預算' })).toBeVisible()
})

test('第二個帳號看不到也改不到第一個帳號的預算', async ({ page }) => {
  const first = await registerViaUi(page)
  await page.goto('/budgets')
  await page.getByLabel('月總額上限（新台幣）').fill('1234')
  await page.getByRole('button', { name: '儲存預算' }).click()
  await expect(page.getByText(/已儲存/)).toBeVisible()

  const firstSession = await signInWithEmulator(first.email, first.password)
  const firstBudgets = await readUserSubcollection(
    firstSession.idToken,
    firstSession.uid,
    'budgets',
  )
  expect(firstBudgets).toHaveLength(1)

  await signOutViaUi(page)
  const second = await registerViaUi(page)
  await page.goto('/budgets')
  await expect(page.getByText('NT$1,234')).toHaveCount(0)
  await expect(page.getByText('未設定').first()).toBeVisible()

  const secondSession = await signInWithEmulator(second.email, second.password)
  const secondReadFirst = await readUserSubcollection(
    secondSession.idToken,
    firstSession.uid,
    'budgets',
  )
  expect(secondReadFirst).toBeNull()

  // 嘗試寫入第一個帳號的預算會被拒絕。
  const writeRes = await writeUserSubcollectionDoc(
    secondSession.idToken,
    firstSession.uid,
    'budgets',
    monthKey(todayInTaipei()),
    { totalLimit: { integerValue: '1' } },
  )
  expect(writeRes.status).toBe(403)
})

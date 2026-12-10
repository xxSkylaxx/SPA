import { expect, test, type Page } from '@playwright/test'
import {
  readUserSubcollection,
  signInWithEmulator,
  writeUserSubcollectionDoc,
} from './support/emulator'
import { registerViaUi, signOutViaUi } from './support/session'

type TransactionInput = {
  type: '支出' | '收入'
  amount: string
  date: string
  category: string
  note: string
}

/** 透過交易表單新增一筆交易。 */
async function addTransaction(
  page: Page,
  input: TransactionInput,
): Promise<void> {
  await page.getByRole('radio', { name: input.type }).check()
  await page.getByLabel('金額（新台幣）').fill(input.amount)
  await page.getByLabel('日期', { exact: true }).fill(input.date)
  await page.getByRole('combobox', { name: '類別', exact: true }).selectOption({
    label: input.category,
  })
  await page.getByLabel('備註').fill(input.note)
  await page.getByRole('button', { name: '新增交易' }).click()
}

test('可新增支出與收入，清單以新台幣呈現並在重新載入後保留', async ({
  page,
}) => {
  await registerViaUi(page)
  await page.goto('/transactions')

  await expect(page.getByText('還沒有任何交易。')).toBeVisible()

  // 錯誤的千分位分組不得被寬鬆解析成合法金額。
  await page.getByLabel('金額（新台幣）').fill('1,2,3')
  await page.getByRole('button', { name: '新增交易' }).click()
  await expect(page.getByText('請輸入大於 0 的整數金額。')).toBeVisible()

  await addTransaction(page, {
    type: '支出',
    amount: '1280',
    date: '2026-01-31',
    category: '餐飲',
    note: '午餐',
  })

  const january = page.getByRole('list', { name: '2026 年 1 月交易' })
  await expect(january).toBeVisible()
  const expenseRow = january.getByRole('listitem').filter({ hasText: '午餐' })
  await expect(expenseRow).toHaveCount(1)
  await expect(expenseRow).toContainText('−NT$1,280')
  await expect(expenseRow).toContainText('2026/01/31')
  await expect(expenseRow).toContainText('餐飲')
  await expect(expenseRow).toContainText('支出')
  await expect(page.getByText('還沒有任何交易。')).toHaveCount(0)

  await addTransaction(page, {
    type: '收入',
    amount: '50000',
    date: '2026-02-01',
    category: '收入',
    note: '薪水',
  })

  const february = page.getByRole('list', { name: '2026 年 2 月交易' })
  const incomeRow = february.getByRole('listitem').filter({ hasText: '薪水' })
  await expect(incomeRow).toHaveCount(1)
  await expect(incomeRow).toContainText('+NT$50,000')
  await expect(incomeRow).toContainText('收入')

  // 重新載入後仍從 Firestore 讀回同一批交易。
  await page.reload()
  await expect(
    page
      .getByRole('list', { name: '2026 年 1 月交易' })
      .getByRole('listitem')
      .filter({ hasText: '午餐' }),
  ).toHaveCount(1)
  await expect(
    page
      .getByRole('list', { name: '2026 年 2 月交易' })
      .getByRole('listitem')
      .filter({ hasText: '薪水' }),
  ).toHaveCount(1)
})

test('可編輯與刪除既有交易，清單立即反映結果', async ({ page }) => {
  await registerViaUi(page)
  await page.goto('/transactions')

  await addTransaction(page, {
    type: '支出',
    amount: '500',
    date: '2026-03-05',
    category: '餐飲',
    note: '早餐',
  })

  const list = page.getByRole('list', { name: '2026 年 3 月交易' })
  const row = list.getByRole('listitem').filter({ hasText: '早餐' })
  await expect(row).toHaveCount(1)

  await row.getByRole('button', { name: '編輯' }).click()
  await expect(
    page.getByRole('heading', { level: 2, name: '編輯交易' }),
  ).toBeVisible()
  await expect(page.getByLabel('金額（新台幣）')).toHaveValue('500')
  await expect(page.getByLabel('備註')).toHaveValue('早餐')

  await page.getByLabel('金額（新台幣）').fill('1500')
  await page.getByLabel('備註').fill('晚餐')
  await page.getByRole('button', { name: '儲存變更' }).click()

  const updatedRow = list.getByRole('listitem').filter({ hasText: '晚餐' })
  await expect(updatedRow).toHaveCount(1)
  await expect(updatedRow).toContainText('−NT$1,500')
  await expect(
    list.getByRole('listitem').filter({ hasText: '早餐' }),
  ).toHaveCount(0)

  page.once('dialog', (dialog) => {
    void dialog.accept()
  })
  await updatedRow.getByRole('button', { name: '刪除' }).click()

  await expect(page.getByText('還沒有任何交易。')).toBeVisible()
  await expect(page.getByRole('list', { name: '2026 年 3 月交易' })).toHaveCount(0)
})

test.describe('台灣日期', () => {
  // 若實作把日期轉成 UTC，月底與月初在洛杉磯時區會落到相鄰日期與月份。
  test.use({ timezoneId: 'America/Los_Angeles' })

  test('月底與月初交易仍歸入台灣時間所屬月份', async ({ page }) => {
    await registerViaUi(page)
    await page.goto('/transactions')

    await addTransaction(page, {
      type: '支出',
      amount: '100',
      date: '2026-01-31',
      category: '購物',
      note: '一月月底',
    })
    await addTransaction(page, {
      type: '收入',
      amount: '200',
      date: '2026-02-01',
      category: '收入',
      note: '二月月初',
    })

    const january = page.getByRole('list', { name: '2026 年 1 月交易' })
    const february = page.getByRole('list', { name: '2026 年 2 月交易' })

    await expect(january.getByRole('listitem')).toHaveCount(1)
    await expect(january).toContainText('2026/01/31')
    await expect(february.getByRole('listitem')).toHaveCount(1)
    await expect(february).toContainText('2026/02/01')
  })
})

test('第二個帳號讀不到也改不到第一個帳號的交易', async ({ page }) => {
  const first = await registerViaUi(page)
  await page.goto('/transactions')

  await addTransaction(page, {
    type: '支出',
    amount: '750',
    date: '2026-04-10',
    category: '交通',
    note: '只屬於第一人',
  })
  await expect(
    page
      .getByRole('list', { name: '2026 年 4 月交易' })
      .getByRole('listitem')
      .filter({ hasText: '只屬於第一人' }),
  ).toHaveCount(1)

  const firstSession = await signInWithEmulator(first.email, first.password)
  const firstDocs = await readUserSubcollection(
    firstSession.idToken,
    firstSession.uid,
    'transactions',
  )
  expect(firstDocs).toHaveLength(1)

  const firstDocName = String(firstDocs?.[0]?.name ?? '')
  const firstDocId = firstDocName.split('/').pop() ?? ''
  expect(firstDocId).not.toBe('')

  await signOutViaUi(page)
  const second = await registerViaUi(page)
  await page.goto('/transactions')

  await expect(page.getByText('還沒有任何交易。')).toBeVisible()
  await expect(page.getByText('只屬於第一人')).toHaveCount(0)

  const secondSession = await signInWithEmulator(second.email, second.password)
  const secondReadFirst = await readUserSubcollection(
    secondSession.idToken,
    firstSession.uid,
    'transactions',
  )
  expect(secondReadFirst).toBeNull()

  // 以第二個帳號改寫第一個帳號的交易會被規則拒絕。
  const writeResponse = await writeUserSubcollectionDoc(
    secondSession.idToken,
    firstSession.uid,
    'transactions',
    firstDocId,
    { note: { stringValue: '入侵' } },
  )
  expect(writeResponse.status).toBe(403)
})

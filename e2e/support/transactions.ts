import type { Page } from '@playwright/test'

/** 交易表單的輸入值；日期格式為 `YYYY-MM-DD`。 */
export type TransactionInput = {
  type: '支出' | '收入'
  amount: string
  date: string
  category: string
  note: string
}

/** 透過交易表單新增一筆交易。 */
export async function addTransaction(
  page: Page,
  input: TransactionInput,
): Promise<void> {
  await page.getByRole('radio', { name: input.type }).check()
  await page.getByLabel('金額（新台幣）').fill(input.amount)
  await page.getByLabel('日期', { exact: true }).fill(input.date)
  await page
    .getByRole('combobox', { name: '類別', exact: true })
    .selectOption({ label: input.category })
  await page.getByLabel('備註', { exact: true }).fill(input.note)
  await page.getByRole('button', { name: '新增交易' }).click()
}

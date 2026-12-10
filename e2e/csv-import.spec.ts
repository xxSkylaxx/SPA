import { expect, test } from '@playwright/test'
import { registerViaUi } from './support/session'

/** 以記憶體內容建立 CSV 檔案，避免測試相依實際檔案。 */
function csvFile(text: string) {
  return {
    name: 'transactions.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(text, 'utf8'),
  }
}

test('CSV 可對應欄位並預覽錯誤列，確認後只寫入有效列', async ({ page }) => {
  await registerViaUi(page)
  await page.goto('/transactions')

  const csv = [
    '金額,日期,類型,類別,備註',
    '100,2026-01-05,支出,餐飲,早餐',
    'abc,2026-01-06,支出,餐飲,金額壞掉',
    '200,2026-01-07,支出,旅遊,未知類別',
    '300,2026-01-08,收入,收入,薪水',
  ].join('\n')

  await page.getByLabel('CSV 檔案').setInputFiles(csvFile(csv))

  // 把日期欄位指到金額欄，預覽必須全部失效，證明對應設定真的驅動預覽。
  await page.getByLabel('日期欄位').selectOption({ label: '金額' })
  await expect(page.getByText('將寫入 0 筆，4 列有錯誤。')).toBeVisible()
  await expect(
    page.getByRole('list', { name: 'CSV 預覽' }),
  ).toContainText('日期格式錯誤，請使用 YYYY-MM-DD')

  // 明確指定欄位對應，確認預覽是由對應設定決定。
  await page.getByLabel('日期欄位').selectOption({ label: '日期' })
  await page.getByLabel('金額欄位').selectOption({ label: '金額' })
  await page.getByLabel('類型欄位').selectOption({ label: '類型' })
  await page.getByLabel('類別欄位').selectOption({ label: '類別' })
  await page.getByLabel('備註欄位').selectOption({ label: '備註' })

  const preview = page.getByRole('list', { name: 'CSV 預覽' })
  await expect(page.getByText('將寫入 2 筆，2 列有錯誤。')).toBeVisible()
  await expect(preview).toContainText('第 3 列')
  await expect(preview).toContainText('第 4 列')
  await expect(preview).toContainText('金額必須是大於 0 的整數')
  await expect(preview).toContainText('找不到類別「旅遊」')

  await page.getByRole('button', { name: '確認匯入' }).click()

  await expect(page.getByText('已匯入 2 筆交易。')).toBeVisible()
  await expect(page.getByRole('list', { name: 'CSV 預覽' })).toHaveCount(0)

  const january = page.getByRole('list', { name: '2026 年 1 月交易' })
  await expect(january.getByRole('listitem')).toHaveCount(2)
  await expect(january).toContainText('早餐')
  await expect(january).toContainText('薪水')
  await expect(january).toContainText('−NT$100')
  await expect(january).toContainText('+NT$300')
  await expect(january).not.toContainText('金額壞掉')
  await expect(january).not.toContainText('旅遊')

  // 重新載入後，寫入的交易仍在。
  await page.reload()
  await expect(
    page
      .getByRole('list', { name: '2026 年 1 月交易' })
      .getByRole('listitem'),
  ).toHaveCount(2)
})

test('預覽後取消不會寫入任何交易', async ({ page }) => {
  await registerViaUi(page)
  await page.goto('/transactions')

  await expect(page.getByText('還沒有任何交易。')).toBeVisible()

  const csv = [
    '日期,金額,類型,類別,備註',
    '2026-02-01,500,支出,餐飲,午餐',
    '2026-02-02,600,支出,交通,捷運',
  ].join('\n')

  await page.getByLabel('CSV 檔案').setInputFiles(csvFile(csv))

  await expect(page.getByText('將寫入 2 筆，0 列有錯誤。')).toBeVisible()

  await page.getByRole('button', { name: '取消匯入' }).click()

  await expect(page.getByRole('list', { name: 'CSV 預覽' })).toHaveCount(0)
  await expect(page.getByText('還沒有任何交易。')).toBeVisible()

  await page.reload()
  await expect(page.getByText('還沒有任何交易。')).toBeVisible()
})

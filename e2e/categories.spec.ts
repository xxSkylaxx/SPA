import { expect, test } from '@playwright/test'
import {
  readUserSubcollection,
  signInWithEmulator,
  writeUserSubcollectionDoc,
} from './support/emulator'
import { registerViaUi, signOutViaUi, signInViaUi } from './support/session'

test('首次登入可看到預設類別清單，且不會自動產生未建立的類別', async ({
  page,
}) => {
  const credentials = await registerViaUi(page)
  await page.goto('/transactions')

  await expect(page.getByRole('heading', { level: 1, name: '交易' })).toBeVisible()
  const list = page.getByRole('list', { name: '類別清單' })
  await expect(list).toBeVisible()
  await expect(list.getByRole('listitem')).toHaveCount(8)
  await expect(list.getByRole('listitem').filter({ hasText: '餐飲' })).toHaveCount(1)
  await expect(list.getByRole('listitem').filter({ hasText: '交通' })).toHaveCount(1)
  await expect(list.getByRole('listitem').nth(0)).toContainText('餐飲')
  await expect(list.getByRole('listitem').nth(7)).toContainText('其他')

  // 重新整理後仍是同一批預設類別，不會重複長出來。
  await page.reload()
  await expect(list.getByRole('listitem')).toHaveCount(8)

  const session = await signInWithEmulator(credentials.email, credentials.password)
  const docs = await readUserSubcollection(session.idToken, session.uid, 'categories')
  expect(docs).toHaveLength(8)
})

test('可新增自訂類別，重新登入後仍存在，且同名類別會被擋下', async ({
  page,
}) => {
  const credentials = await registerViaUi(page)
  await page.goto('/transactions')

  await page.getByLabel('類別名稱').fill('旅遊')
  await page.getByRole('button', { name: '新增類別' }).click()

  const list = page.getByRole('list', { name: '類別清單' })
  await expect(list.getByRole('listitem').filter({ hasText: '旅遊' })).toHaveCount(1)

  // 同名（含前後空白）不可重複建立。
  await page.getByLabel('類別名稱').fill(' 旅遊 ')
  await page.getByRole('button', { name: '新增類別' }).click()
  await expect(page.getByRole('alert')).toContainText('已存在')
  await expect(list.getByRole('listitem').filter({ hasText: '旅遊' })).toHaveCount(1)

  await signOutViaUi(page)
  await signInViaUi(page, credentials)
  await page.goto('/transactions')
  await expect(
    page.getByRole('list', { name: '類別清單' }).getByRole('listitem').filter({ hasText: '旅遊' }),
  ).toHaveCount(1)
})

test('第二個帳號看不到也改不到第一個帳號的類別', async ({ page }) => {
  const first = await registerViaUi(page)
  await page.goto('/transactions')
  await page.getByLabel('類別名稱').fill('只屬於第一人')
  await page.getByRole('button', { name: '新增類別' }).click()
  await expect(
    page.getByRole('list', { name: '類別清單' }).getByRole('listitem').filter({ hasText: '只屬於第一人' }),
  ).toHaveCount(1)

  const firstSession = await signInWithEmulator(first.email, first.password)
  const firstDocs = await readUserSubcollection(firstSession.idToken, firstSession.uid, 'categories')
  const firstOnly = (firstDocs ?? []).find((doc) => JSON.stringify(doc).includes('只屬於第一人'))
  expect(firstOnly).toBeTruthy()

  await signOutViaUi(page)
  const second = await registerViaUi(page)
  await page.goto('/transactions')
  const list = page.getByRole('list', { name: '類別清單' })
  await expect(list.getByRole('listitem').filter({ hasText: '只屬於第一人' })).toHaveCount(0)
  await expect(list.getByRole('listitem')).toHaveCount(8)

  const secondSession = await signInWithEmulator(second.email, second.password)
  const secondReadFirst = await readUserSubcollection(secondSession.idToken, firstSession.uid, 'categories')
  expect(secondReadFirst).toBeNull()

  // 嘗試寫入第一個帳號的 categories 會被拒絕。
  const writeRes = await writeUserSubcollectionDoc(
    secondSession.idToken,
    firstSession.uid,
    'categories',
    'hacked',
    { name: { stringValue: '入侵' } },
  )
  expect(writeRes.status).toBe(403)
})

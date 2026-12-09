import { expect, test, type Locator, type Page } from '@playwright/test'
import { registerViaUi } from './support/session'

type Rgb = [number, number, number]

function parseRgb(color: string): Rgb {
  const match = /rgba?\(([^)]+)\)/.exec(color)

  if (!match) {
    throw new Error(`無法解析顏色：${color}`)
  }

  const [red, green, blue] = match[1]
    .split(',')
    .slice(0, 3)
    .map((part) => Number(part.trim()))

  return [red, green, blue]
}

function relativeLuminance([red, green, blue]: Rgb): number {
  const channel = (value: number) => {
    const normalized = value / 255

    return normalized <= 0.03928
      ? normalized / 12.92
      : ((normalized + 0.055) / 1.055) ** 2.4
  }

  return (
    0.2126 * channel(red) + 0.7152 * channel(green) + 0.0722 * channel(blue)
  )
}

function contrastRatio(first: Rgb, second: Rgb): number {
  const luminances = [relativeLuminance(first), relativeLuminance(second)].sort(
    (left, right) => right - left,
  )

  return (luminances[0] + 0.05) / (luminances[1] + 0.05)
}

async function readColumnCount(card: Locator): Promise<number> {
  return card.locator('..').evaluate((element) => {
    const columns = getComputedStyle(element).gridTemplateColumns

    return columns.split(' ').filter(Boolean).length
  })
}

async function readThemeColors(page: Page): Promise<{ fg: string; bg: string }> {
  return page.evaluate(() => {
    const heading = document.querySelector('h1')

    if (!heading) {
      throw new Error('找不到頁面標題')
    }

    return {
      fg: getComputedStyle(heading).color,
      bg: getComputedStyle(document.body).backgroundColor,
    }
  })
}

test.describe('375px 手機', () => {
  test.use({ viewport: { width: 375, height: 812 } })

  test('顯示單欄與底部導覽，且沒有水平捲動', async ({ page }) => {
    await registerViaUi(page)

    const cards = page.getByRole('article')
    await expect(cards).toHaveCount(4)

    const first = await cards.nth(0).boundingBox()
    const second = await cards.nth(1).boundingBox()

    expect(second?.y ?? 0).toBeGreaterThan((first?.y ?? 0) + 8)
    expect(await readColumnCount(cards.first())).toBe(1)

    const bottomNav = page.getByRole('navigation', { name: '主要導覽' })
    await expect(bottomNav).toBeVisible()

    const links = bottomNav.getByRole('link')
    await expect(links).toHaveCount(4)

    for (const link of await links.all()) {
      const box = await link.boundingBox()

      expect(box?.width ?? 0).toBeGreaterThanOrEqual(44)
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44)
    }

    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    )

    expect(overflow).toBeLessThanOrEqual(1)
  })
})

for (const width of [640, 768]) {
  test.describe(`${width}px 平板`, () => {
    test.use({ viewport: { width, height: 1024 } })

    test('顯示兩欄內容與收合的圖示側欄', async ({ page }) => {
      await registerViaUi(page)

      const cards = page.getByRole('article')
      const first = await cards.nth(0).boundingBox()
      const second = await cards.nth(1).boundingBox()

      expect(Math.abs((first?.y ?? 0) - (second?.y ?? 0))).toBeLessThan(2)
      expect(await readColumnCount(cards.first())).toBe(2)

      const sideNav = page.getByRole('navigation', { name: '主要導覽' })
      await expect(sideNav).toBeVisible()

      const navBox = await sideNav.boundingBox()

      expect(navBox?.width ?? 0).toBeLessThan(100)
      await expect(sideNav.getByRole('link')).toHaveCount(4)
    })
  })
}

for (const width of [1024, 1440]) {
  test.describe(`${width}px 桌機`, () => {
    test.use({ viewport: { width, height: 900 } })

    test('顯示完整側欄與 12 欄格線', async ({ page }) => {
      await registerViaUi(page)

      const sideNav = page.getByRole('navigation', { name: '主要導覽' })
      await expect(sideNav).toBeVisible()

      const navBox = await sideNav.boundingBox()

      expect(navBox?.width ?? 0).toBeGreaterThanOrEqual(200)
      await expect(sideNav.getByRole('link')).toHaveCount(4)

      const cards = page.getByRole('article')
      expect(await readColumnCount(cards.first())).toBe(12)
    })
  })
}

test('預設跟隨系統明暗，且可用根元素 class 覆寫', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await registerViaUi(page)

  const light = await readThemeColors(page)

  expect(light.bg).not.toBe(light.fg)
  expect(
    contrastRatio(parseRgb(light.fg), parseRgb(light.bg)),
  ).toBeGreaterThanOrEqual(4.5)

  await page.emulateMedia({ colorScheme: 'dark' })

  const dark = await readThemeColors(page)

  expect(dark.bg).not.toBe(light.bg)
  expect(
    contrastRatio(parseRgb(dark.fg), parseRgb(dark.bg)),
  ).toBeGreaterThanOrEqual(4.5)

  await page.evaluate(() => document.documentElement.classList.add('light'))

  const forcedLight = await readThemeColors(page)

  expect(forcedLight.bg).toBe(light.bg)

  await page.emulateMedia({ colorScheme: 'light' })
  await page.evaluate(() => {
    document.documentElement.classList.remove('light')
    document.documentElement.classList.add('dark')
  })

  const forcedDark = await readThemeColors(page)

  expect(forcedDark.bg).toBe(dark.bg)
})

test('中文字使用 IBM Plex Sans TC，金額使用 IBM Plex Mono 等寬數字', async ({
  page,
}) => {
  await registerViaUi(page)

  const bodyFont = await page.evaluate(
    () => getComputedStyle(document.body).fontFamily,
  )

  expect(bodyFont).toContain('IBM Plex Sans TC')

  const amount = page.getByText('+NT$0', { exact: true })
  await expect(amount).toBeVisible()

  const amountStyles = await amount.evaluate((element) => {
    const style = getComputedStyle(element)

    return { family: style.fontFamily, numeric: style.fontVariantNumeric }
  })

  expect(amountStyles.family).toContain('IBM Plex Mono')
  expect(amountStyles.numeric).toContain('tabular-nums')
})

test('鍵盤可依序到達四個導覽項目，焦點外框可見且不被遮住', async ({
  page,
}) => {
  await registerViaUi(page)

  const links = page
    .getByRole('navigation', { name: '主要導覽' })
    .getByRole('link')

  await expect(links).toHaveCount(4)

  const labels = ['總覽', '交易', '預算', '目標']

  for (const label of labels) {
    let reached = false

    for (let attempt = 0; attempt < 15 && !reached; attempt += 1) {
      await page.keyboard.press('Tab')
      reached = await page.evaluate(
        (target) =>
          document.activeElement?.getAttribute('aria-label') === target,
        label,
      )
    }

    expect(reached, `Tab 應能依序到達「${label}」`).toBe(true)

    const state = await page.evaluate(() => {
      const active = document.activeElement

      if (!(active instanceof Element)) {
        return null
      }

      const style = getComputedStyle(active)
      const rect = active.getBoundingClientRect()
      const centerX = rect.left + rect.width / 2
      const centerY = rect.top + rect.height / 2
      const topElement = document.elementFromPoint(centerX, centerY)

      return {
        outlineStyle: style.outlineStyle,
        outlineWidth: Number.parseFloat(style.outlineWidth),
        inViewport:
          rect.top >= 0 &&
          rect.left >= 0 &&
          rect.bottom <= window.innerHeight &&
          rect.right <= window.innerWidth,
        unobstructed:
          active === topElement || active.contains(topElement as Node | null),
      }
    })

    expect(state).not.toBeNull()
    expect(state?.outlineStyle).toBe('solid')
    expect(state?.outlineWidth ?? 0).toBeGreaterThanOrEqual(2)
    expect(state?.inViewport).toBe(true)
    expect(state?.unobstructed).toBe(true)
  }
})

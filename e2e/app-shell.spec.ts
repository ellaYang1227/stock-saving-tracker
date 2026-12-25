import { expect, test } from '@playwright/test'

const TABS = ['總覽', '股利', '研究', '試算', '設定']

test.describe('App 外框與分頁列', () => {
  test('點分頁會換頁，目前的分頁標示為 current', async ({ page }) => {
    await page.goto('/')
    const nav = page.getByRole('navigation', { name: '主選單' })
    await expect(nav.getByRole('link')).toHaveText(TABS)

    await nav.getByRole('link', { name: '股利' }).click()
    await expect(page).toHaveURL(/\/dividends$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('股利')
    await expect(page).toHaveTitle('股利｜存股小帳本')
    await expect(nav.getByRole('link', { name: '股利' })).toHaveAttribute('aria-current', 'page')
  })

  test('分頁的點擊區域至少 44×44px', async ({ page }) => {
    await page.goto('/')
    for (const link of await page.getByRole('navigation', { name: '主選單' }).getByRole('link').all()) {
      const box = await link.boundingBox()
      expect(box?.width).toBeGreaterThanOrEqual(44)
      expect(box?.height).toBeGreaterThanOrEqual(44)
    }
  })

  // 原型下方的 16px 就是手勢列的位置，不能再加一次安全區高度
  for (const { inset, height, name } of [
    { inset: 34, height: 78, name: '有手勢列（直向）' },
    { inset: 21, height: 78, name: '有手勢列（橫向）' },
    { inset: 0, height: 62, name: '沒有手勢列' },
  ]) {
    test(`${name}時分頁列高 ${height}px，下方沒有多餘留白`, async ({ page }) => {
      const client = await page.context().newCDPSession(page)
      await client.send('Emulation.setSafeAreaInsetsOverride', { insets: { bottom: inset } })
      await page.goto('/')
      const box = await page.getByRole('navigation', { name: '主選單' }).boundingBox()
      expect(box?.height).toBeCloseTo(height, 0)
    })
  }

  // 規則見 docs/design/ui-rules.md〈頁面與卡片〉
  for (const { name, width, height, notch, column } of [
    { name: '手機橫向', width: 844, height: 390, notch: 47, column: 844 },
    { name: '平板直向', width: 1032, height: 1376, notch: 0, column: 1032 },
    { name: '平板橫向', width: 1180, height: 820, notch: 0, column: 576 },
    { name: '桌機', width: 1280, height: 800, notch: 0, column: 576 },
  ]) {
    test(`${name}：分頁列底色滿版，內容寬 ${column}px`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      const client = await page.context().newCDPSession(page)
      await client.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: notch, right: notch } })
      await page.goto('/')
      const nav = page.getByRole('navigation', { name: '主選單' })
      expect((await nav.boundingBox())?.width, '分頁列底色').toBeCloseTo(width, 0)
      expect((await nav.getByRole('list').boundingBox())?.width, '分頁').toBeCloseTo(column, 0)
      expect((await page.getByRole('main').boundingBox())?.width, '內容').toBeCloseTo(column, 0)
      const heading = await page.getByRole('heading', { level: 1 }).boundingBox()
      expect(heading?.x, '內容左邊').toBeCloseTo((width - column) / 2 + Math.max(16, notch), 0)
    })
  }

  test('每個分頁都沒有整頁水平捲軸', async ({ page }) => {
    for (const path of ['/', '/dividends', '/research', '/calculator', '/settings']) {
      await page.goto(path)
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      )
      expect(overflow, path).toBe(false)
    }
  })

  test('不存在的網址回到總覽', async ({ page }) => {
    await page.goto('/no-such-page')
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('總覽')
  })

  test('沒有設定 Supabase 時，設定頁說明登入還沒設定', async ({ page }) => {
    await page.goto('/settings')
    await expect(page.getByRole('region', { name: '帳號' })).toContainText('登入功能還沒設定。')
  })
})

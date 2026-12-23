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

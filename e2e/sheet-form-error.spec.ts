import { expect } from '@playwright/test'
import { test } from './devServer.ts'

test.describe.configure({ timeout: 60_000 })

for (const colorScheme of ['light', 'dark'] as const) {
  test(`底部視窗表單按 Enter 送出失敗：錯誤卡取得焦點，只有紅色外框、沒有瀏覽器焦點框（${colorScheme}）`, async ({ page, devUrl }) => {
    await page.emulateMedia({ colorScheme })
    await page.goto(new URL('/dev/components', devUrl).href)
    // 開發伺服器第一次開頁要邊載入邊編譯，等久一點
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('共用元件範例', { timeout: 30_000 })

    const section = page.locator('section').filter({ has: page.getByRole('heading', { name: '底部視窗表單', exact: true }) })
    await section.getByLabel(/^送出結果/).selectOption({ label: '失敗：網路斷線' })
    await section.getByRole('button', { name: '新增券商帳戶' }).click()
    const dialog = page.getByRole('dialog', { name: '新增券商帳戶' })
    const field = dialog.getByRole('textbox', { name: /帳戶名稱/ })
    await field.fill('國泰證券')
    await field.press('Enter')

    const card = dialog.getByRole('group', { name: '無法儲存' })
    await expect(card).toBeFocused({ timeout: 10_000 })
    // 確認真的是鍵盤操作的焦點，不然瀏覽器本來就不畫焦點框
    expect(await card.evaluate((el) => el.matches(':focus-visible'))).toBe(true)
    await expect(card).toHaveCSS('outline-style', 'none')

    const red = await card.getByText('無法儲存', { exact: true }).evaluate((el) => getComputedStyle(el).color)
    await expect(card).toHaveCSS('border-top-style', 'solid')
    await expect(card).toHaveCSS('border-top-width', '1px')
    await expect(card).toHaveCSS('border-top-color', red)

    await page.keyboard.press('Tab')
    await expect(dialog.getByRole('button', { name: '取消' })).toBeFocused()
  })
}

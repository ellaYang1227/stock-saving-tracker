import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test as base } from '@playwright/test'
import { createServer } from 'vite'

// 範例畫面（/dev/components）建置後的檔案沒有，而 CI「lint 與建置」不啟動 playwright.config.ts 的開發伺服器，
// 所以這裡自己開一個：用空的埠與獨立的快取資料夾，不和別的伺服器互相影響；envDir 關掉，不讀 .env.local 的正式 Supabase 設定
const test = base.extend<object, { devUrl: string }>({
  devUrl: [
    // Playwright 規定第一個參數要用解構寫法
    // eslint-disable-next-line no-empty-pattern
    async ({}, use) => {
      const cacheDir = await mkdtemp(join(tmpdir(), 'stock-e2e-vite-'))
      const server = await createServer({ cacheDir, envDir: false, logLevel: 'error', server: { port: 0 } })
      try {
        await server.listen()
        const url = server.resolvedUrls?.local[0]
        if (!url) throw new Error('開發伺服器沒有啟動')
        await use(url)
      } finally {
        await server.close()
        await rm(cacheDir, { recursive: true, force: true })
      }
    },
    { scope: 'worker', timeout: 60_000 },
  ],
})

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

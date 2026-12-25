import { expect } from '@playwright/test'
import { test } from './devServer.ts'

test.describe.configure({ timeout: 60_000 })

// 高度含外框，照原型設計規範〈提示卡〉的圖；規則見 docs/design/ui-rules.md〈回饋與狀態〉
for (const { trigger, height, buttonGap } of [
  { trigger: '成功', height: 47 },
  { trigger: '成功＋說明', height: 66.5 },
  { trigger: '錯誤', height: 47 },
  { trigger: '錯誤＋說明', height: 66.5 },
  { trigger: '帶按鈕（藍綠）', height: 54, buttonGap: 9 },
  { trigger: '帶按鈕（紅）', height: 54, buttonGap: 9 },
  { trigger: '帶按鈕＋說明', height: 70, buttonGap: 17 },
]) {
  test(`提示卡「${trigger}」高 ${height}px`, async ({ page, devUrl }) => {
    await page.goto(new URL('/dev/components', devUrl).href)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('共用元件範例', { timeout: 30_000 })
    await page.getByRole('button', { name: trigger, exact: true }).click()

    const card = page.locator('div.border:has(> svg):has(> div > b)')
    await expect(card).toHaveCount(1)
    const box = await card.boundingBox()
    expect(Math.abs((box?.height ?? 0) - height)).toBeLessThanOrEqual(0.5)

    if (buttonGap === undefined) return
    // 按鈕上緣到卡片外緣：外框 1px＋留白
    const button = await card.getByRole('button', { name: /^(更新|再試一次)$/ }).boundingBox()
    expect(Math.abs((button?.y ?? 0) - (box?.y ?? 0) - buttonGap)).toBeLessThanOrEqual(0.5)
    expect(button?.height).toBeCloseTo(36, 0)
  })
}

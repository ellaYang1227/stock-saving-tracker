import { expect, type Locator } from '@playwright/test'
import { test } from './devServer.ts'

test.describe.configure({ timeout: 60_000 })

const LOOK = {
  light: { surface: 'rgb(255, 255, 255)', ink: 'rgb(11, 18, 32)', line: 'linear-gradient(90deg, rgb(47, 107, 255), rgb(57, 167, 193))', ring: /47, 107, 255, 0\.22/, errorRing: /198, 40, 40, 0\.22/ },
  dark: { surface: 'rgb(19, 22, 30)', ink: 'rgb(232, 238, 248)', line: 'linear-gradient(90deg, rgb(91, 140, 255), rgb(34, 211, 238))', ring: /91, 140, 255, 0\.22/, errorRing: /255, 107, 107, 0\.22/ },
}

const look = (field: Locator) =>
  field.evaluate((el) => {
    const style = getComputedStyle(el)
    return {
      height: el.getBoundingClientRect().height,
      // 外框＋內距：聚焦前後相同，文字才不跳動
      textLeft: parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft),
      borderColor: style.borderTopColor,
      background: style.backgroundImage,
      backgroundColor: style.backgroundColor,
      shadow: style.boxShadow,
    }
  })

for (const colorScheme of ['light', 'dark'] as const) {
  test(`欄位聚焦是漸層外框加主色光暈、文字不跳動，錯誤欄位是紅色（${colorScheme}）`, async ({ page, devUrl }) => {
    await page.emulateMedia({ colorScheme })
    await page.goto(new URL('/dev/components', devUrl).href)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('共用元件範例', { timeout: 30_000 })
    const form = page.locator('form').first()

    for (const field of [form.locator('input').first(), form.locator('select').first()]) {
      const before = await look(field)
      await field.focus()
      const after = await look(field)
      expect(after.background).toContain(LOOK[colorScheme].line)
      expect(after.shadow).toMatch(LOOK[colorScheme].ring)
      // 沒有底色時，Windows 的 Chrome 深色模式會把選項畫成白底淺字
      expect(after.backgroundColor).toBe(LOOK[colorScheme].surface)
      expect(after.height).toBe(before.height)
      // 螢幕像素比是 1 時 1.5px 外框會畫成 1px，容許半個像素
      expect(Math.abs(after.textLeft - before.textLeft)).toBeLessThanOrEqual(0.5)
    }

    const option = form.locator('select option').first()
    await expect(option).toHaveCSS('background-color', LOOK[colorScheme].surface)
    await expect(option).toHaveCSS('color', LOOK[colorScheme].ink)

    await form.locator('button[type=submit]').click()
    const invalid = form.locator('[aria-invalid=true]').first()
    await expect(invalid).toBeFocused()
    const error = await look(invalid)
    const red = await form.locator('p.text-up').first().evaluate((el) => getComputedStyle(el).color)
    expect(error.borderColor).toBe(red)
    expect(error.shadow).toMatch(LOOK[colorScheme].errorRing)
  })
}

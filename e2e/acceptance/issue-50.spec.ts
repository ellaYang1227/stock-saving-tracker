import { expect, test, type Locator, type Page } from '@playwright/test'
import { DEV_URL } from '../../playwright.config.ts'

// https://github.com/ellaYang1227/stock-saving-tracker/issues/50
// 底部視窗表單：送出失敗時錯誤顯示在視窗內「儲存」上方
//
// 範例畫面 /dev/components 只在本機開發時註冊，建置後的檔案不含它
// （https://github.com/ellaYang1227/stock-saving-tracker/issues/41〈驗收測試〉T14），
// 所以這個檔案連 playwright.config.ts 的開發伺服器（DEV_URL，已清空 Supabase 設定），不連任何 Supabase、不寫入資料。
//
// 範例畫面的約定（issue〈驗收測試〉前置條件，Ella 2026-12-23 確認）：
// - 區塊標題「底部視窗表單」，裡面有選單「送出結果（送出延遲 2 秒）」：成功／失敗：網路斷線／失敗：資料庫擋下，對得到欄位
// - 按鈕「新增券商帳戶」打開底部視窗；視窗標題「新增券商帳戶」，必填欄位「帳戶名稱」，按鈕「取消」「儲存」
// - 成功時視窗關閉，提示卡「已新增券商帳戶」
// - 錯誤卡和「儲存」的間距 12px（示意 B 的 .inline{margin-bottom:12px}）；視窗內不另放報讀用的重複文字

const ERROR_TITLE = '無法儲存'
const ERROR_DESCRIPTION = '網路不穩或伺服器暫時沒有回應。你填的內容都還在，請再按一次儲存。'
const SUBMIT_TIMEOUT = 10_000
const CARD_GAP = 12

test.use({ baseURL: DEV_URL })
test.describe.configure({ timeout: 60_000 })

function section(page: Page, title: string) {
  return page.locator('section').filter({ has: page.getByRole('heading', { name: title, exact: true }) })
}

/** 畫面上看得到的提示卡文字（不算報讀用的 live region 裡的同一段文字） */
function toastText(page: Page, text: string) {
  return page
    .getByText(text, { exact: true })
    .and(page.locator(':not([role="status"] *):not([role="alert"] *)'))
}

/**
 * 在頁面裡計時：提示卡從出現到消失幾毫秒。要在觸發前呼叫，回傳的函式等到消失後給結果。
 * 不從測試端計時，機器忙的時候測試端的等待會變長，量到的時間不準
 */
async function watchToast(page: Page, text: string) {
  const watch = await page.evaluateHandle((title) => {
    const isShown = () =>
      [...document.querySelectorAll('b')].some((el) => el.textContent === title && !el.closest('[role="status"], [role="alert"]'))
    const duration = new Promise<number>((resolve) => {
      let shownAt: number | null = null
      const observer = new MutationObserver(() => {
        if (shownAt === null && isShown()) shownAt = performance.now()
        else if (shownAt !== null && !isShown()) {
          observer.disconnect()
          resolve(performance.now() - shownAt)
        }
      })
      observer.observe(document.body, { childList: true, subtree: true })
    })
    return { duration }
  }, text)
  return () => watch.evaluate(({ duration }) => duration)
}

function sheet(page: Page) {
  return page.getByRole('dialog', { name: '新增券商帳戶' })
}

async function openDemo(page: Page) {
  await page.goto('/dev/components')
  // 開發伺服器第一次開頁要邊載入邊編譯，等久一點
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('共用元件範例', { timeout: 30_000 })
}

async function setResult(page: Page, label: string) {
  await section(page, '底部視窗表單').getByLabel(/^送出結果/).selectOption({ label })
}

async function openSheet(page: Page) {
  await section(page, '底部視窗表單').getByRole('button', { name: '新增券商帳戶' }).click()
  await expect(sheet(page)).toBeVisible()
  return sheet(page)
}

async function failOnce(page: Page, name = '國泰證券') {
  await setResult(page, '失敗：網路斷線')
  const dialog = await openSheet(page)
  await dialog.getByRole('textbox', { name: /帳戶名稱/ }).fill(name)
  await dialog.getByRole('button', { name: '儲存' }).click()
  await expect(dialog.getByText(ERROR_TITLE, { exact: true })).toBeVisible({ timeout: SUBMIT_TIMEOUT })
  return dialog
}

/** 從文字往上找到有外框的那一層（卡片本身），讀出外觀 */
async function cardLook(text: Locator) {
  return text.evaluate((node) => {
    let el: HTMLElement | null = node as HTMLElement
    while (el && parseFloat(getComputedStyle(el).borderTopWidth) === 0) el = el.parentElement
    if (!el) throw new Error('找不到有外框的卡片')
    const style = getComputedStyle(el)
    const titleStyle = getComputedStyle(node as HTMLElement)
    const rect = el.getBoundingClientRect()
    return {
      borderColor: style.borderTopColor,
      borderWidth: style.borderTopWidth,
      borderRadius: style.borderTopLeftRadius,
      boxShadow: style.boxShadow,
      titleColor: titleStyle.color,
      titleWeight: Number(titleStyle.fontWeight),
      hasIcon: el.querySelector('svg') !== null,
      hasCloseButton: el.querySelector('button[aria-label="關閉提示"]') !== null,
      top: rect.top,
      bottom: rect.bottom,
      left: rect.left,
      right: rect.right,
    }
  })
}

/** 視窗（dialog）以外、內容含指定文字的最底層元素數量（含報讀用的 live region） */
async function countOutsideDialog(page: Page, text: string) {
  return page.evaluate(
    (target) =>
      [...document.body.querySelectorAll('*')].filter(
        (el) => !el.closest('dialog') && el.children.length === 0 && (el.textContent ?? '').includes(target),
      ).length,
    text,
  )
}

/**
 * 文字顏色和它實際的底色的對比：從視窗底色開始，往下把視窗到文字之間每一層的底色疊上去
 * （background-color，加上 background-image 漸層的第一個顏色，例如提示卡「bg-bg 上疊 surface-card」的寫法），再疊上半透明的文字顏色
 */
async function contrastOnSheet(text: Locator) {
  return text.evaluate((node) => {
    const canvas = document.createElement('canvas')
    canvas.width = 1
    canvas.height = 1
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) throw new Error('canvas 不能用')
    type Rgba = readonly [number, number, number, number]
    const rgba = (color: string): Rgba => {
      ctx.clearRect(0, 0, 1, 1)
      ctx.fillStyle = color
      ctx.fillRect(0, 0, 1, 1)
      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
      return [r, g, b, a / 255]
    }
    const over = ([fr, fg, fb, fa]: Rgba, [br, bg, bb]: Rgba): Rgba => [
      fr * fa + br * (1 - fa),
      fg * fa + bg * (1 - fa),
      fb * fa + bb * (1 - fa),
      1,
    ]
    const dialog = (node as HTMLElement).closest('dialog')
    if (!dialog) throw new Error('不在視窗裡')
    const layers: HTMLElement[] = []
    for (let el = node as HTMLElement; el !== dialog; el = el.parentElement as HTMLElement) layers.unshift(el)
    let back = over(rgba(getComputedStyle(dialog).backgroundColor), [255, 255, 255, 1])
    for (const el of layers) {
      const style = getComputedStyle(el)
      back = over(rgba(style.backgroundColor), back)
      const gradient = /gradient\((?:[^()]|\([^()]*\))*?(rgba?\([^()]*\)|oklch\([^()]*\)|#[0-9a-f]{3,8})/i.exec(style.backgroundImage)
      if (gradient) back = over(rgba(gradient[1]), back)
    }
    const fore = over(rgba(getComputedStyle(node as HTMLElement).color), back)
    const luminance = ([r, g, b]: Rgba) => {
      const channel = (c: number) => {
        const v = c / 255
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
      }
      return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
    }
    const [lf, lb] = [luminance(fore), luminance(back)]
    return (Math.max(lf, lb) + 0.05) / (Math.min(lf, lb) + 0.05)
  })
}

test.describe('底部視窗表單的送出錯誤', () => {
  test('T1 AC1：送出失敗時錯誤卡在視窗內「儲存」正上方，畫面下方沒有錯誤提示卡', async ({ page }) => {
    await openDemo(page)
    const dialog = await failOnce(page)
    const title = dialog.getByText(ERROR_TITLE, { exact: true })
    await expect(dialog.getByText(ERROR_DESCRIPTION, { exact: true })).toBeVisible()

    const card = await cardLook(title)
    const save = await dialog.getByRole('button', { name: '儲存' }).boundingBox()
    expect(save).not.toBeNull()
    if (!save) return
    expect(card.bottom, '錯誤卡在「儲存」上方').toBeLessThanOrEqual(save.y)
    expect(Math.abs(save.y - card.bottom - CARD_GAP), `錯誤卡和「儲存」間距 ${CARD_GAP}px`).toBeLessThanOrEqual(1)
    expect(card.right > save.x && card.left < save.x + save.width, '錯誤卡和「儲存」左右重疊').toBe(true)

    expect(await countOutsideDialog(page, ERROR_TITLE), '畫面下方不出現錯誤提示卡').toBe(0)
    await page.waitForTimeout(500)
    expect(await countOutsideDialog(page, ERROR_TITLE), '稍後也沒有出現錯誤提示卡').toBe(0)
  })

  test('T1 AC1：錯誤卡樣式同錯誤提示卡，沒有 × 和陰影', async ({ page }) => {
    await openDemo(page)
    // 參考：範例畫面的錯誤提示卡
    await section(page, '提示卡').getByRole('button', { name: '錯誤＋說明' }).click()
    const toastTitle = toastText(page, '無法刪除帳戶')
    await expect(toastTitle).toBeVisible()
    const toast = await cardLook(toastTitle)
    await page.getByRole('button', { name: '關閉提示' }).click()
    await expect(toastTitle).toBeHidden()

    const dialog = await failOnce(page)
    const card = await cardLook(dialog.getByText(ERROR_TITLE, { exact: true }))
    expect(card.borderColor, '外框顏色同錯誤提示卡').toBe(toast.borderColor)
    expect(card.borderWidth, '外框粗細同錯誤提示卡').toBe(toast.borderWidth)
    expect(card.borderRadius, '圓角同錯誤提示卡').toBe(toast.borderRadius)
    expect(card.titleColor, '標題顏色同錯誤提示卡').toBe(toast.titleColor)
    expect(card.titleWeight, '標題粗體').toBeGreaterThanOrEqual(700)
    expect(card.hasIcon, '有圖示').toBe(true)
    expect(card.hasCloseButton, '沒有 ×').toBe(false)
    await expect(dialog.getByRole('button', { name: '關閉提示' })).toHaveCount(0)
    expect(card.boxShadow, '沒有陰影').toBe('none')
  })

  test('T1 AC2：錯誤卡出現時焦點移到錯誤卡，視窗與已填內容都保留', async ({ page }) => {
    await openDemo(page)
    const dialog = await failOnce(page, '國泰證券')
    const focused = page.locator(':focus')
    await expect(focused).toContainText(ERROR_TITLE)
    await expect(focused).toContainText(ERROR_DESCRIPTION)
    await expect(dialog.locator(':focus'), '焦點在視窗內').toHaveCount(1)
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('textbox', { name: /帳戶名稱/ })).toHaveValue('國泰證券')
  })

  test('T1 AC1：欄位錯誤照舊顯示在欄位下方，不出現錯誤卡', async ({ page }) => {
    await openDemo(page)
    // 前端驗證：必填沒填
    const dialog = await openSheet(page)
    await dialog.getByRole('button', { name: '儲存' }).click()
    const field = dialog.getByRole('textbox', { name: /帳戶名稱/ })
    await expect(field).toHaveAttribute('aria-invalid', 'true')
    await expect(field).toBeFocused()
    await expect(dialog.getByText(ERROR_TITLE, { exact: true })).toHaveCount(0)
    await dialog.getByRole('button', { name: '取消' }).click()
    await expect(dialog).toBeHidden()

    // 後端擋下、對得到欄位
    await setResult(page, '失敗：資料庫擋下，對得到欄位')
    const again = await openSheet(page)
    const name = again.getByRole('textbox', { name: /帳戶名稱/ })
    await name.fill('國泰證券')
    await again.getByRole('button', { name: '儲存' }).click()
    await expect(name).toHaveAttribute('aria-invalid', 'true', { timeout: SUBMIT_TIMEOUT })
    await expect(name).toBeFocused()
    await expect(again.getByText(ERROR_TITLE, { exact: true })).toHaveCount(0)
    expect(await countOutsideDialog(page, ERROR_TITLE)).toBe(0)
  })

  test('T2 AC3：再按儲存時錯誤卡先收起，又失敗時重新出現、焦點再移過去', async ({ page }) => {
    await openDemo(page)
    const dialog = await failOnce(page)
    const title = dialog.getByText(ERROR_TITLE, { exact: true })

    await dialog.getByRole('button', { name: '儲存' }).click()
    await expect(title, '按下儲存就先收起').toBeHidden({ timeout: 1000 })
    await expect(title, '又失敗時重新出現').toBeVisible({ timeout: SUBMIT_TIMEOUT })
    await expect(page.locator(':focus')).toContainText(ERROR_TITLE)
    await expect(dialog.getByRole('textbox', { name: /帳戶名稱/ })).toHaveValue('國泰證券')
    expect(await countOutsideDialog(page, ERROR_TITLE)).toBe(0)
  })

  test('T2 AC3：改欄位內容、等待都不會讓錯誤卡消失', async ({ page }) => {
    await openDemo(page)
    const dialog = await failOnce(page)
    const title = dialog.getByText(ERROR_TITLE, { exact: true })

    await dialog.getByRole('textbox', { name: /帳戶名稱/ }).fill('富邦證券')
    await expect(title, '改欄位內容不消失').toBeVisible()
    // 比提示卡的 3 秒久
    await page.waitForTimeout(4500)
    await expect(title, '不會自己消失').toBeVisible()
  })

  for (const [how, close] of [
    ['取消', (page: Page) => sheet(page).getByRole('button', { name: '取消' }).click()],
    ['Esc', (page: Page) => page.keyboard.press('Escape')],
    ['點遮罩', (page: Page) => page.mouse.click(5, 5)],
  ] as const) {
    test(`T2 AC3：用「${how}」關閉視窗後再打開，不會留著錯誤卡`, async ({ page }) => {
      await openDemo(page)
      await failOnce(page)
      await close(page)
      await expect(sheet(page)).toBeHidden()
      expect(await countOutsideDialog(page, ERROR_TITLE), '關閉後也不改顯示提示卡').toBe(0)

      const dialog = await openSheet(page)
      await expect(dialog.getByText(ERROR_TITLE, { exact: true })).toHaveCount(0)
      await expect(dialog.getByText(ERROR_DESCRIPTION, { exact: true })).toHaveCount(0)
    })
  }

  test('T3 AC4：成功時視窗關閉，畫面下方顯示藍綠色提示卡，3 秒後消失', async ({ page }) => {
    await openDemo(page)
    // 參考：範例畫面的成功提示卡
    await section(page, '提示卡').getByRole('button', { name: '成功', exact: true }).click()
    const reference = toastText(page, '已儲存')
    await expect(reference).toBeVisible()
    const okLook = await cardLook(reference)
    await expect(reference).toBeHidden({ timeout: 5000 })

    // 先失敗一次，關掉再成功
    await failOnce(page)
    await sheet(page).getByRole('button', { name: '取消' }).click()
    await setResult(page, '成功')
    const dialog = await openSheet(page)
    await dialog.getByRole('textbox', { name: /帳戶名稱/ }).fill('國泰證券')
    const shownFor = await watchToast(page, '已新增券商帳戶')
    await dialog.getByRole('button', { name: '儲存' }).click()

    await expect(dialog, '成功時視窗關閉').toBeHidden({ timeout: SUBMIT_TIMEOUT })
    const toastTitle = toastText(page, '已新增券商帳戶')
    await expect(toastTitle).toBeVisible()
    const toast = await cardLook(toastTitle)
    expect(toast.borderColor, '藍綠色，同成功提示卡').toBe(okLook.borderColor)
    expect(toast.titleColor).toBe(okLook.titleColor)
    const tabBar = await page.getByRole('navigation', { name: '主選單' }).boundingBox()
    expect(tabBar).not.toBeNull()
    if (tabBar) expect(toast.bottom, '在分頁列上方').toBeLessThanOrEqual(tabBar.y + 0.5)

    await expect(toastTitle, '3 秒後消失').toBeHidden({ timeout: 10_000 })
    const duration = await shownFor()
    expect(duration, '還沒到 3 秒不會消失').toBeGreaterThan(2900)
    expect(duration, '3 秒後消失').toBeLessThan(5000)
  })

  test('T4 AC5：頁內表單送出失敗仍用畫面下方的錯誤提示卡', async ({ page }) => {
    await openDemo(page)
    const form = section(page, '表單')
    await form.getByLabel(/^送出結果/).selectOption({ label: '失敗：網路斷線' })
    await form.getByRole('textbox', { name: /帳戶名稱/ }).fill('國泰證券')
    await form.getByRole('textbox', { name: /手續費折數/ }).fill('6')
    await form.getByRole('button', { name: '儲存' }).click()

    const toastTitle = toastText(page, ERROR_TITLE)
    await expect(toastTitle).toBeVisible({ timeout: SUBMIT_TIMEOUT })
    expect(await toastTitle.evaluate((el) => el.closest('dialog') === null && el.closest('section') === null)).toBe(true)
    await expect(page.getByRole('button', { name: '關閉提示' })).toBeVisible()
  })

  test('T4 AC5：刪除確認視窗失敗仍用畫面下方的錯誤提示卡', async ({ page }) => {
    await openDemo(page)
    const demo = section(page, '確認視窗與動作選單')
    await demo.getByLabel(/^刪除結果/).selectOption({ label: '失敗' })
    await demo.getByRole('button', { name: '刪除帳戶' }).click()
    const confirm = page.getByRole('alertdialog', { name: '刪除這個帳戶？' })
    await expect(confirm).toBeVisible()
    await confirm.getByRole('button', { name: '刪除' }).click()

    await expect(confirm).toBeHidden({ timeout: SUBMIT_TIMEOUT })
    const toastTitle = toastText(page, '無法刪除帳戶')
    await expect(toastTitle).toBeVisible()
    expect(await toastTitle.evaluate((el) => el.closest('dialog') === null)).toBe(true)
    await expect(page.getByRole('button', { name: '關閉提示' })).toBeVisible()
  })

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`T6 AC7：${colorScheme === 'light' ? '淺色' : '深色'}模式下錯誤卡不擋住「儲存」、文字看得清楚`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      await openDemo(page)
      const dialog = await failOnce(page)
      const save = dialog.getByRole('button', { name: '儲存' })
      await save.scrollIntoViewIfNeeded()
      await expect(save, '「儲存」完整在畫面內').toBeInViewport({ ratio: 1 })
      const notCovered = await save.evaluate((button) => {
        const rect = button.getBoundingClientRect()
        const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
        return hit !== null && (hit === button || button.contains(hit))
      })
      expect(notCovered, '「儲存」沒有被蓋住').toBe(true)

      const title = dialog.getByText(ERROR_TITLE, { exact: true })
      await title.scrollIntoViewIfNeeded()
      await expect(title).toBeInViewport()
      expect(await contrastOnSheet(title), '標題對比至少 4.5').toBeGreaterThanOrEqual(4.5)
      expect(
        await contrastOnSheet(dialog.getByText(ERROR_DESCRIPTION, { exact: true })),
        '說明對比至少 4.5',
      ).toBeGreaterThanOrEqual(4.5)

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      )
      expect(overflow, '沒有整頁水平捲軸').toBe(false)
    })
  }
})

// 不用 e2e 測的項目：
// - T5（AC2）iPhone VoiceOver 唸出「無法儲存」與說明：要在實機開旁白，人工驗收；e2e 只驗焦點移到錯誤卡、卡片含標題與說明
// - AC6 ui-rules〈回饋與狀態〉補例外、規格紀錄記一筆：文件，審查時對照
// - AC5「獨立一頁的表單」：main 上還沒有獨立一頁的表單（US-1.4 券商帳戶），這裡只測頁內表單與刪除確認視窗

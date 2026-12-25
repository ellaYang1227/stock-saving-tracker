import { readFile } from 'node:fs/promises'
import { expect, type Locator, type Page } from '@playwright/test'
import {
  createRecorder,
  recordSheetEdges,
  recordStateBox,
  recordToast,
  type Look,
  type Measured,
  type Theme,
} from './design/look.ts'
import { test } from './devServer.ts'

// 範例頁（/dev/components）的共用元件和原型逐項比對：尺寸與間距差超過 1px，或顏色、字級、粗細、圓角、框線、陰影不同就失敗。
// 基準 design/prototype.json 是從原型量出來的，不手動改；原型改了用 design/measure-prototype.ts 重量
test.describe.configure({ timeout: 90_000 })
test.use({ deviceScaleFactor: 2, contextOptions: { reducedMotion: 'reduce' } })

const TOLERANCE_PX = 1

/** 和原型不同、照這裡的值比對；要新增例外先問 Ella，確認後寫上日期 */
const EXCEPTIONS: Record<string, Look> = {
  // 沒有手勢列時下方不留 16px，高 62px；有手勢列時和原型一樣 78px（2026-12-25）
  分頁列: { height: 62 },
  // 原型的手機畫面行高 1.55、設計規範頁 1.5，App 一律 1.5（2026-12-25）
  '動作選單／列': { height: 70.5 },
}

async function measureApp(page: Page, devUrl: string): Promise<Measured> {
  await page.goto(new URL('/dev/components', devUrl).href)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('共用元件範例', { timeout: 30_000 })
  const recorder = createRecorder()
  const { look, gap } = recorder
  const section = (title: string) =>
    page.locator('section').filter({ has: page.getByRole('heading', { name: title, exact: true }) })
  const button = (parent: Locator, name: string) => parent.getByRole('button', { name, exact: true })

  await look('頁面標題', 'text', page.getByRole('heading', { level: 1 }))

  const buttons = section('按鈕')
  await look('主要按鈕', 'control', button(buttons, '主要'))
  await look('次要按鈕', 'control', button(buttons, '次要'))
  await look('刪除按鈕', 'control', button(buttons, '刪除'))
  await look('純文字按鈕', 'control', button(buttons, '純文字按鈕'))
  await look('卡片', 'box', section('卡片').getByText('卡片內容'))

  const form = section('表單').locator('form')
  const [name, fee] = [form.getByLabel('帳戶名稱'), form.getByLabel('手續費折數')]
  const labels = form.locator('label > span:first-child')
  await look('欄位標籤', 'text', labels.first())
  await look('輸入框', 'control', name)
  await gap('標籤到輸入框', [labels.first(), 'bottom'], [name, 'top'])
  await gap('欄位之間', [name, 'bottom'], [labels.nth(1), 'top'])
  await name.focus()
  await look('輸入框（聚焦）', 'control', name)
  await fee.focus()
  const error = form.getByText('請輸入帳戶名稱')
  await look('輸入框（錯誤）', 'control', name)
  await look('錯誤文字', 'text', error)
  await gap('輸入框到錯誤文字', [name, 'bottom'], [error, 'top'])

  const tabs = page.getByRole('navigation', { name: '主選單' })
  await look('分頁列', 'box', tabs)
  await look('分頁（未選）', 'text', tabs.getByRole('link').first())

  const states = section('資料狀態')
  for (const [value, stateName, title] of [
    ['empty', '沒有資料', '還沒有持股'],
    ['error', '載入失敗', '無法載入資料'],
  ] as const) {
    await states.getByLabel('狀態').selectOption(value)
    const heading = states.getByText(title, { exact: true })
    await expect(heading).toBeVisible()
    const card = heading.locator('..')
    await recordStateBox(recorder, stateName, {
      card,
      badge: card.locator('> div').first(),
      icon: card.locator('> div > svg'),
      title: heading,
      description: card.locator('p'),
      button: card.getByRole('button').first(),
    })
  }
  await states.getByLabel('狀態').selectOption('loading')
  await look('骨架', 'box', states.locator('[role=status] i').first())

  const toasts = section('提示卡')
  for (const [toastName, trigger] of [
    ['成功', '成功'],
    ['一般＋說明', '成功＋說明'],
    ['錯誤', '錯誤'],
    ['錯誤＋說明', '錯誤＋說明'],
    ['帶按鈕', '帶按鈕（藍綠）'],
    ['帶按鈕（紅）', '帶按鈕（紅）'],
    ['帶按鈕＋說明', '帶按鈕＋說明'],
  ] as const) {
    // 重新整理讓畫面上只有這一張，不用等前一張消失
    await page.reload()
    await button(toasts, trigger).click()
    const card = page.locator('div.border:has(> svg):has(> div > b)')
    await expect(card).toHaveCount(1)
    const close = card.getByRole('button', { name: /關閉/ })
    await recordToast(recorder, `提示卡 ${toastName}`, {
      card,
      title: card.locator('b'),
      description: toastName.includes('說明') ? card.locator('b + *') : undefined,
      button: toastName.includes('按鈕') ? card.getByRole('button', { name: /^(更新|再試一次)$/ }) : undefined,
      close: (await close.count()) > 0 ? close.locator('svg') : undefined,
    })
  }

  await page.reload()
  const sheets = section('確認視窗與動作選單')
  const sheet = page.locator('dialog[open]')
  await button(sheets, '刪除帳戶').click()
  const [title, description] = [sheet.getByRole('heading'), sheet.locator('p')]
  const [cancel, remove] = [button(sheet, '取消'), button(sheet, '刪除')]
  await look('確認視窗／標題', 'text', title)
  await look('確認視窗／說明', 'text', description)
  await look('確認視窗／取消', 'control', cancel)
  await look('確認視窗／刪除', 'control', remove)
  // 內容區在上緣框線裡面
  await recordSheetEdges(recorder, '確認視窗', sheet.locator('> div'), title, remove)
  await gap('確認視窗：標題到說明', [title, 'bottom'], [description, 'top'])
  await gap('確認視窗：說明到按鈕', [description, 'bottom'], [cancel, 'top'])
  await gap('確認視窗：兩顆按鈕之間', [cancel, 'right'], [remove, 'left'])
  await cancel.click()

  await button(sheets, '動作選單').click()
  const rows = sheet.getByRole('button').filter({ has: page.locator('small') })
  await look('底部視窗', 'box', sheet)
  await look('動作選單／列', 'box', rows.first())
  await look('動作選單／列標題', 'text', rows.first().locator('b'))
  await look('動作選單／列說明', 'text', rows.first().locator('small'))
  await look('動作選單／箭頭', 'icon', rows.first().locator('svg'))
  await look('動作選單／取消', 'control', cancel)
  await recordSheetEdges(recorder, '動作選單', sheet.locator('> div'), title, cancel)
  await gap('動作選單：標題到第一列', [title, 'bottom'], [rows.first(), 'top'])
  await gap('動作選單：列到取消', [rows.last(), 'bottom'], [cancel, 'top'])
  await look('底部視窗遮罩', 'box', sheet, '::backdrop')

  // 範例頁不在分頁裡，選取的樣子到總覽頁量
  await page.goto(devUrl)
  const selected = tabs.getByRole('link', { name: '總覽' })
  await look('分頁（選取）', 'text', selected)
  await look('分頁／圖示', 'icon', selected.locator('svg'))
  await gap('分頁列：上緣到圖示', [tabs, 'top'], [selected.locator('svg'), 'top'])
  return recorder.measured
}

const isSame = (expected: string | number, actual: string | number | undefined) =>
  typeof expected === 'number' && typeof actual === 'number'
    ? Math.abs(expected - actual) <= TOLERANCE_PX
    : expected === actual

/** 一行一個不同的地方，失敗訊息直接看得出哪個元件差多少 */
function listDifferences(prototype: Measured, app: Measured): string[] {
  const looks = Object.entries(prototype.looks).flatMap(([name, look]) =>
    Object.entries({ ...look, ...EXCEPTIONS[name] })
      .filter(([property, expected]) => !isSame(expected, app.looks[name]?.[property]))
      .map(([property, expected]) => `${name} ${property}：原型 ${expected}，App ${app.looks[name]?.[property] ?? '沒有量'}`),
  )
  const gaps = Object.entries(prototype.gaps)
    .filter(([name, expected]) => !isSame(expected, app.gaps[name]))
    .map(([name, expected]) => `${name}：原型 ${expected}，App ${app.gaps[name] ?? '沒有量'}`)
  return [...looks, ...gaps]
}

for (const theme of ['light', 'dark'] satisfies Theme[]) {
  test(`共用元件和原型一致（${theme === 'light' ? '淺色' : '深色'}）`, async ({ page, devUrl }) => {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
    const file = await readFile(new URL('design/prototype.json', import.meta.url), 'utf8')
    const prototype = JSON.parse(file) as Record<Theme, Measured>
    expect(listDifferences(prototype[theme], await measureApp(page, devUrl))).toEqual([])
  })
}

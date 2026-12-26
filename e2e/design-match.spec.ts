import { readFile } from 'node:fs/promises'
import { expect, type Locator, type Page } from '@playwright/test'
import {
  BROWSER_ARGS,
  createRecorder,
  recordSheetEdges,
  recordStateBox,
  recordToast,
  TOASTS,
  type Look,
  type Measured,
  type Recorder,
  type Theme,
} from './design/look.ts'
import { test } from './devServer.ts'

// 範例頁（/dev/components）的共用元件和原型逐項比對：高度、行高、內距、間距差超過 1px，或字級、粗細、字距、圓角、
// 框線、顏色、陰影不同就失敗。基準 design/prototype.json 是從原型量出來的，不手動改。
// 新的共用元件：design/measure-prototype.ts 和這裡都要加，再重跑腳本新增基準；只加一邊會失敗。
// 沒有自動比對、要看「原型／App」並排圖的：圖示的圖形與線條粗細、下拉選單的箭頭、sm 欄位（原型只有文字說明）、
// 骨架的排列、送出中的按鈕、欄位下方的說明（原型沒有）
test.describe.configure({ timeout: 90_000 })
test.use({ launchOptions: { args: BROWSER_ARGS }, contextOptions: { reducedMotion: 'reduce' } })

const TOLERANCE_PX = 1
/** 只有這幾項和間距容許差 1px，其他要完全相同 */
const TOLERANT_PROPERTIES = ['height', 'width', 'lineHeight', 'paddingLeft', 'paddingRight']

/** 和原型不同、照這裡的值比對；要新增例外先問 Ella，確認後寫上日期 */
const EXCEPTIONS: Record<string, Look> = {
  // 沒有手勢列時下方不留 16px，高 62px；有手勢列時和原型一樣 78px（2026-12-25）
  分頁列: { height: 62 },
  // 原型的手機畫面行高 1.55、設計規範頁 1.5，App 一律 1.5（2026-12-25）
  '動作選單／列': { height: 70.5 },
}

const section = (page: Page, title: string) =>
  page.locator('section').filter({ has: page.getByRole('heading', { name: title, exact: true }) })
const button = (parent: Locator, name: string) => parent.getByRole('button', { name, exact: true })

async function measureButtons({ look, gap }: Recorder, page: Page) {
  const buttons = section(page, '按鈕')
  const title = page.getByRole('heading', { level: 1 })
  await look('頁面標題', 'text', title)
  await gap('頁面標題：內容上緣到標題', [page.getByRole('main'), 'top'], [title, 'top'])
  await look('刪除文字按鈕', 'control', button(buttons, '刪除（純文字）'))
  await look('主要按鈕', 'control', button(buttons, '主要'))
  await look('次要按鈕', 'control', button(buttons, '次要'))
  await look('刪除按鈕', 'control', button(buttons, '刪除'))
  await look('純文字按鈕', 'control', button(buttons, '純文字按鈕'))
  await look('卡片', 'box', section(page, '卡片').getByText('卡片內容'))
}

async function measureFields({ look, gap }: Recorder, page: Page) {
  const form = section(page, '表單').locator('form')
  const labels = form.locator('label > span:first-child')
  const [name, select] = [form.getByLabel('帳戶名稱'), form.getByLabel('市場')]
  await look('欄位標籤', 'text', labels.first())
  await look('輸入框', 'control', name)
  await look('下拉選單', 'control', select)
  await gap('標籤到輸入框', [labels.first(), 'bottom'], [name, 'top'])
  await gap('欄位之間', [name, 'bottom'], [labels.nth(1), 'top'])
  await name.focus()
  await look('輸入框（聚焦）', 'control', name)
  await select.focus()
  await look('下拉選單（聚焦）', 'control', select)
  const error = form.getByText('請輸入帳戶名稱')
  await look('輸入框（錯誤）', 'control', name)
  await look('錯誤文字', 'text', error)
  await gap('輸入框到錯誤文字', [name, 'bottom'], [error, 'top'])
}

async function measureSegments({ look, gap }: Recorder, page: Page) {
  const group = section(page, '分段切換').getByRole('group', { name: '買賣' })
  const [selected, track] = [button(group, '買進'), button(group, '買進').locator('..')]
  await look('分段切換', 'box', track)
  await look('分段切換／選取', 'control', selected)
  await look('分段切換／未選', 'control', button(group, '賣出'))
  await gap('分段切換：標籤到底塊', [group.getByText('買賣'), 'bottom'], [track, 'top'])
  await gap('分段切換：左緣到選取塊', [track, 'left'], [selected, 'left'])
}

async function measureSwitch({ look, gap }: Recorder, page: Page) {
  const toggle = section(page, '表單').getByRole('switch', { name: '設為預設帳戶' })
  const [row, label] = [toggle.locator('..'), toggle.locator('..').getByText('設為預設帳戶')]
  await look('開關列', 'box', row)
  await look('開關列／標籤', 'control', label)
  await look('開關（關）', 'box', toggle)
  await look('開關（關）／圓點', 'box', toggle, '::after')
  await gap('開關列：左緣到標籤', [row, 'left'], [label, 'left'])
  await gap('開關列：開關到右緣', [toggle, 'right'], [row, 'right'])
  await toggle.click()
  await look('開關（開）', 'box', toggle)
}

/** 下一層頁面（獨立一頁的表單）的標題列 */
async function measureSubpage({ look, gap }: Recorder, page: Page, devUrl: string) {
  await page.goto(new URL('/dev/components/detail', devUrl).href)
  const [title, done] = [page.getByRole('heading', { level: 1 }), button(page.locator('form'), '完成')]
  await look('下一層標題', 'text', title)
  await look('下一層標題列／圖示', 'icon', done.locator('svg'))
  await gap('下一層標題列：內容上緣到標題', [page.getByRole('main'), 'top'], [title, 'top'])
  await gap('下一層標題列：左緣到圖示', [page.locator('form'), 'left'], [done.locator('svg'), 'left'])
  await gap('下一層標題列：標題到下一個元件', [title, 'bottom'], [page.locator('fieldset'), 'top'])
}

async function measureStates(recorder: Recorder, page: Page) {
  const states = section(page, '資料狀態')
  for (const [value, name, title] of [
    ['empty', '沒有資料', '還沒有持股'],
    ['error', '載入失敗', '無法載入資料'],
  ] as const) {
    await states.getByLabel('狀態').selectOption(value)
    const heading = states.getByText(title, { exact: true })
    await expect(heading).toBeVisible()
    const card = heading.locator('..')
    await recordStateBox(recorder, name, {
      card,
      badge: card.locator('> div').first(),
      icon: card.locator('> div > svg'),
      title: heading,
      description: card.locator('p'),
      button: card.getByRole('button').first(),
    })
  }
  await states.getByLabel('狀態').selectOption('loading')
  await recorder.look('骨架', 'box', states.locator('[role=status] i').first())
}

/** 範例頁觸發每種提示卡的按鈕，順序和 TOASTS 相同 */
const TOAST_TRIGGERS = [
  '成功',
  '成功＋說明',
  '錯誤',
  '錯誤＋說明',
  '帶按鈕（藍綠）',
  '帶按鈕（紅）',
  '帶按鈕＋說明',
  '帶按鈕＋說明（紅）',
]

async function measureToasts(recorder: Recorder, page: Page) {
  const card = page.locator('div.border:has(> svg):has(> div > b)')
  await page.clock.install()
  for (const [index, { name, hasDescription, hasButton, hasClose }] of TOASTS.entries()) {
    // 重新整理讓畫面上只有這一張，不用等前一張消失
    await page.reload()
    const trigger = button(section(page, '提示卡'), TOAST_TRIGGERS[index] ?? name)
    await trigger.waitFor()
    // 成功與一般資訊的提示卡 3 秒後自動消失，機器忙時還沒量完就不見，所以觸發前先停住頁面的時鐘。
    // 要等頁面畫好才停（載入時會用到計時器）；時鐘只能往後跳，停在一小時後，執行再慢也不會變成過去
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 60 * 60 * 1000)
    await trigger.click()
    await expect(card).toHaveCount(1)
    await recordToast(recorder, `提示卡 ${name}`, {
      card,
      title: card.locator('b'),
      description: hasDescription ? card.locator('b + *') : undefined,
      button: hasButton ? card.getByRole('button', { name: /^(更新|再試一次)$/ }) : undefined,
      close: hasClose ? card.getByRole('button', { name: /關閉/ }).locator('svg') : undefined,
    })
    await page.clock.resume()
  }
  await page.reload()
}

async function measureConfirm(recorder: Recorder, page: Page) {
  const { look, gap } = recorder
  const sheet = page.locator('dialog[open]')
  const [title, description] = [sheet.getByRole('heading'), sheet.locator('p')]
  const [cancel, remove] = [button(sheet, '取消'), button(sheet, '刪除')]
  await button(section(page, '確認視窗與動作選單'), '刪除帳戶').click()
  await look('確認視窗／標題', 'text', title)
  await look('確認視窗／說明', 'text', description)
  await look('確認視窗／取消', 'control', cancel)
  await look('確認視窗／刪除', 'control', remove)
  await recordSheetEdges(recorder, '確認視窗', sheet, title, remove)
  await gap('確認視窗：標題到說明', [title, 'bottom'], [description, 'top'])
  await gap('確認視窗：說明到按鈕', [description, 'bottom'], [cancel, 'top'])
  await gap('確認視窗：兩顆按鈕之間', [cancel, 'right'], [remove, 'left'])
  await cancel.click()
}

async function measureActionSheet(recorder: Recorder, page: Page) {
  const { look, gap } = recorder
  const sheet = page.locator('dialog[open]')
  const [title, cancel] = [sheet.getByRole('heading'), button(sheet, '取消')]
  const rows = sheet.getByRole('button').filter({ has: page.locator('small') })
  await button(section(page, '確認視窗與動作選單'), '動作選單').click()
  await look('底部視窗', 'box', sheet)
  await look('底部視窗遮罩', 'box', sheet, '::backdrop')
  await look('動作選單／標題', 'text', title)
  await look('動作選單／列', 'box', rows.first())
  await look('動作選單／列標題', 'text', rows.first().locator('b'))
  await look('動作選單／列說明', 'text', rows.first().locator('small'))
  await look('動作選單／箭頭', 'icon', rows.first().locator('svg'))
  await look('動作選單／刪除列標題', 'text', rows.last().locator('b'))
  await expect(rows.last().locator('svg'), '刪除列沒有箭頭').toHaveCount(0)
  await look('動作選單／取消', 'control', cancel)
  await recordSheetEdges(recorder, '動作選單', sheet, title, cancel)
  await gap('動作選單：標題到第一列', [title, 'bottom'], [rows.first(), 'top'])
  await gap('動作選單：列到取消', [rows.last(), 'bottom'], [cancel, 'top'])
}

/** 範例頁不在分頁裡，到總覽頁才有選取的分頁 */
async function measureTabs({ look, gap }: Recorder, page: Page, devUrl: string) {
  await page.goto(devUrl)
  const tabs = page.getByRole('navigation', { name: '主選單' })
  const selected = tabs.getByRole('link', { name: '總覽' })
  await look('分頁列', 'box', tabs)
  await look('分頁（選取）', 'text', selected)
  await look('分頁（未選）', 'text', tabs.getByRole('link', { name: '設定' }))
  await look('分頁／圖示', 'icon', selected.locator('svg'))
  await gap('分頁列：上緣到圖示', [tabs, 'top'], [selected.locator('svg'), 'top'])
}

const isWithinTolerance = (expected: string | number | undefined, actual: string | number | undefined) =>
  typeof expected === 'number' && typeof actual === 'number' && Math.abs(expected - actual) <= TOLERANCE_PX

/** 一行一個不同的地方，失敗訊息直接看得出哪個元件差多少；只有一邊量到的也算不同 */
function listDifferences(prototype: Measured, app: Measured): string[] {
  const unmatched = [
    ...Object.keys(EXCEPTIONS).filter((name) => !(name in prototype.looks)),
    ...Object.keys(app.looks).filter((name) => !(name in prototype.looks)),
    ...Object.keys(app.gaps).filter((name) => !(name in prototype.gaps)),
  ].map((name) => `${name}：基準沒有這一項`)
  const looks = Object.entries(prototype.looks).flatMap(([name, look]) =>
    Object.entries({ ...look, ...EXCEPTIONS[name] })
      .filter(([property, expected]) => {
        const actual = app.looks[name]?.[property]
        return !(expected === actual || (TOLERANT_PROPERTIES.includes(property) && isWithinTolerance(expected, actual)))
      })
      .map(([property, expected]) => `${name} ${property}：原型 ${expected}，App ${app.looks[name]?.[property] ?? '沒有量'}`),
  )
  const gaps = Object.entries(prototype.gaps)
    .filter(([name, expected]) => !isWithinTolerance(expected, app.gaps[name]))
    .map(([name, expected]) => `${name}：原型 ${expected}，App ${app.gaps[name] ?? '沒有量'}`)
  return [...unmatched, ...looks, ...gaps]
}

for (const theme of ['light', 'dark'] satisfies Theme[]) {
  test(`共用元件和原型一致（${theme === 'light' ? '淺色' : '深色'}）`, async ({ page, devUrl }) => {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
    await page.goto(new URL('/dev/components', devUrl).href)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('共用元件範例', { timeout: 30_000 })
    const recorder = createRecorder()
    await measureButtons(recorder, page)
    await measureSegments(recorder, page)
    await measureFields(recorder, page)
    await measureSwitch(recorder, page)
    await measureStates(recorder, page)
    await measureToasts(recorder, page)
    await measureConfirm(recorder, page)
    await measureActionSheet(recorder, page)
    await measureSubpage(recorder, page, devUrl)
    await measureTabs(recorder, page, devUrl)

    const file = await readFile(new URL('design/prototype.json', import.meta.url), 'utf8')
    const prototype = JSON.parse(file) as Record<Theme, Measured>
    expect(listDifferences(prototype[theme], recorder.measured)).toEqual([])
  })
}

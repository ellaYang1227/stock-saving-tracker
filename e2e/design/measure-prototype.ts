/**
 * 從原型量出每個元件的尺寸與顏色，存成 prototype.json（design-match.spec.ts 的基準）。
 * 原型改了、或新增要比對的元件才需要重跑：在原型頁面另存 HTML，執行
 *   node e2e/design/measure-prototype.ts <HTML 路徑> <原型版本>
 * 重跑後看 prototype.json 的差異：原型沒改時，原本就有的值不應該變
 */
import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium, type Browser, type Locator, type Page } from '@playwright/test'
import {
  BROWSER_ARGS,
  createRecorder,
  recordSheetEdges,
  recordStateBox,
  recordToast,
  TOASTS,
  type Recorder,
  type Theme,
} from './look.ts'

const [htmlPath, version] = process.argv.slice(2)
if (!htmlPath || !version) throw new Error('用法：node e2e/design/measure-prototype.ts <HTML 路徑> <原型版本>')

/** 只比外觀、不比高度：內容不同，高度本來就不一樣 */
async function lookWithoutHeight({ look, measured }: Recorder, name: string, locator: Locator) {
  await look(name, 'box', locator)
  delete measured.looks[name]?.height
}

async function measureButtons(recorder: Recorder, buttons: Locator, list: Locator) {
  const { look } = recorder
  await look('主要按鈕', 'control', buttons.locator('.btn').first())
  await look('次要按鈕', 'control', buttons.locator('.btn.ghost'))
  await look('刪除按鈕', 'control', buttons.locator('.btn.danger'))
  await look('純文字按鈕', 'control', buttons.locator('.ib'))
  await lookWithoutHeight(recorder, '卡片', list.locator('.cd'))
}

async function measureToasts(recorder: Recorder, toasts: Locator) {
  for (const [index, { name, hasDescription, hasButton, hasClose }] of TOASTS.entries()) {
    const card = toasts.locator('.toast').nth(index)
    await recordToast(recorder, `提示卡 ${name}`, {
      card,
      title: card.locator('b'),
      description: hasDescription ? card.locator('.ds') : undefined,
      button: hasButton ? card.locator('.ta') : undefined,
      close: hasClose ? card.locator('.tx svg') : undefined,
    })
  }
}

async function measureConfirm(recorder: Recorder, sheet: Locator) {
  const { look, gap } = recorder
  const [title, description] = [sheet.locator('h3'), sheet.locator('p')]
  const [cancel, remove] = [sheet.locator('.btn.ghost'), sheet.locator('.btn.danger')]
  await look('確認視窗／標題', 'text', title)
  await look('確認視窗／說明', 'text', description)
  await look('確認視窗／取消', 'control', cancel)
  await look('確認視窗／刪除', 'control', remove)
  await recordSheetEdges(recorder, '確認視窗', sheet, title, remove)
  await gap('確認視窗：標題到說明', [title, 'bottom'], [description, 'top'])
  await gap('確認視窗：說明到按鈕', [description, 'bottom'], [cancel, 'top'])
  await gap('確認視窗：兩顆按鈕之間', [cancel, 'right'], [remove, 'left'])
}

async function measureFields({ look, gap }: Recorder, fields: Locator) {
  const [normal, focused, invalid] = [fields.first(), fields.nth(1), fields.nth(2)]
  const input = normal.locator('input')
  await look('欄位標籤', 'text', normal.locator('span'))
  await look('輸入框', 'control', input)
  await look('輸入框（聚焦）', 'control', focused.locator('input'))
  await look('輸入框（錯誤）', 'control', invalid.locator('input'))
  await look('錯誤文字', 'text', invalid.locator('.ferr'))
  await gap('標籤到輸入框', [normal.locator('span'), 'bottom'], [input, 'top'])
  await gap('輸入框到錯誤文字', [invalid.locator('input'), 'bottom'], [invalid.locator('.ferr'), 'top'])
  await gap('欄位之間', [input, 'bottom'], [focused.locator('span'), 'top'])
}

async function measureTabs({ look, gap }: Recorder, page: Page) {
  const tabs = page.locator('#tabs')
  const icon = tabs.locator('button.on svg')
  await look('頁面標題', 'text', page.locator('#scr .hd h2'))
  await look('分頁列', 'box', tabs)
  await look('分頁（選取）', 'text', tabs.locator('button.on .tl'))
  await look('分頁（未選）', 'text', tabs.locator('button:not(.on) .tl').first())
  await look('分頁／圖示', 'icon', icon)
  await gap('分頁列：上緣到圖示', [tabs, 'top'], [icon, 'top'])
}

async function measureStates(recorder: Recorder, page: Page) {
  const card = page.locator('#scr .stbox')
  for (const [value, name] of [
    ['empty', '沒有資料'],
    ['err', '載入失敗'],
  ] as const) {
    await page.selectOption('#dsT', value)
    await recordStateBox(recorder, name, {
      card,
      badge: card.locator('.st-ic'),
      icon: card.locator('.st-ic svg'),
      title: card.locator('.st-t'),
      description: card.locator('.st-s'),
      button: card.locator('.btn').first(),
    })
  }
  await page.selectOption('#dsT', 'load')
  await lookWithoutHeight(recorder, '骨架', page.locator('#scr .sk').first())
  await page.selectOption('#dsT', 'ok')
}

async function measureSelect({ look }: Recorder, page: Page) {
  await page.locator('#map [data-id="2.1"]').click()
  const select = page.locator('#scr .fld select').first()
  await look('下拉選單', 'control', select)
  await select.focus()
  await look('下拉選單（聚焦）', 'control', select)
}

async function measureActionSheet(recorder: Recorder, page: Page) {
  const { look, gap } = recorder
  const sheet = page.locator('#sheetW .in')
  const [title, rows, cancel] = [sheet.locator('h3'), sheet.locator('.act-r'), sheet.locator('.btn.ghost')]
  await page.locator('#map [data-id="2.4"]').click()
  await page.getByRole('button', { name: '新增交易或轉帳' }).click()
  await lookWithoutHeight(recorder, '底部視窗遮罩', page.locator('#sheetW .sheet'))
  await lookWithoutHeight(recorder, '底部視窗', sheet)
  await look('動作選單／標題', 'text', title)
  await look('動作選單／列', 'box', rows.first())
  await look('動作選單／列標題', 'text', rows.first().locator('b'))
  await look('動作選單／列說明', 'text', rows.first().locator('small'))
  await look('動作選單／箭頭', 'icon', rows.first().locator('svg'))
  await look('動作選單／取消', 'control', cancel)
  await recordSheetEdges(recorder, '動作選單', sheet, title, cancel)
  await gap('動作選單：標題到第一列', [title, 'bottom'], [rows.first(), 'top'])
  await gap('動作選單：列到取消', [rows.last(), 'bottom'], [cancel, 'top'])
  await cancel.click()

  // 有刪除列的選單：點一筆交易
  await page.locator('#scr [data-act=txrow]').first().click()
  await look('動作選單／刪除列標題', 'text', sheet.locator('.act-r.del b'))
}

/** 券商帳戶的新增、編輯頁：標題列、分段切換、開關 */
async function measureAccountForm({ look, gap }: Recorder, page: Page) {
  const scr = page.locator('#scr')
  const [title, segments, toggle] = [scr.locator('.hd h2'), scr.locator('.seg').first(), scr.locator('.sw2')]
  await page.locator('#map [data-id="1.4"]').click()
  // 點故事卡會捲到標示的卡片，捲回最上面再量標題的位置
  await scr.evaluate((element) => element.scrollTo(0, 0))
  await gap('頁面標題：內容上緣到標題', [scr, 'top'], [title, 'top'])
  await look('刪除文字按鈕', 'control', scr.locator('.btn.dtxt'))
  await scr.locator('[data-act=newacc]').click()
  await look('分段切換', 'box', segments)
  await look('分段切換／選取', 'control', segments.locator('button.on'))
  await look('分段切換／未選', 'control', segments.locator('button:not(.on)'))
  await gap('分段切換：標籤到底塊', [scr.locator('.lb').first(), 'bottom'], [segments, 'top'])
  await gap('分段切換：左緣到選取塊', [segments, 'left'], [segments.locator('button.on'), 'left'])
  await look('開關列', 'box', scr.locator('.tog'))
  await look('開關列／標籤', 'control', scr.locator('.tog span'))
  await look('開關（關）', 'box', toggle)
  await look('開關（關）／圓點', 'box', toggle, '::after')
  await gap('開關列：左緣到標籤', [scr.locator('.tog'), 'left'], [scr.locator('.tog span'), 'left'])
  await gap('開關列：開關到右緣', [toggle, 'right'], [scr.locator('.tog'), 'right'])
  await toggle.click()
  await look('開關（開）', 'box', toggle)
  await scr.locator('[data-act=dcancel]').click()

  await scr.locator('[data-act=editacc]').first().click()
  const done = scr.locator('.hd .ib')
  await look('下一層標題', 'text', title)
  await look('下一層標題列／圖示', 'icon', done.locator('svg'))
  await gap('下一層標題列：內容上緣到標題', [scr, 'top'], [title, 'top'])
  await gap('下一層標題列：左緣到圖示', [scr.locator('.hd'), 'left'], [done.locator('svg'), 'left'])
  await gap('下一層標題列：標題到下一個元件', [title, 'bottom'], [scr.locator('.fld').first(), 'top'])
}

async function measure(browser: Browser, theme: Theme) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 }, reducedMotion: 'reduce' })
  await page.goto(pathToFileURL(resolve(htmlPath ?? '')).href, { waitUntil: 'domcontentloaded' })
  const recorder = createRecorder()
  // 設計規範頁的元件：依標題找，每個元件有淺色、深色各一格
  const spec = (title: string) =>
    page.locator(`#dg-cs h4:text-is("${title}") ~ .two`).first().locator(`[data-t=${theme}]`)
  await measureButtons(recorder, spec('按鈕'), spec('清單與標籤'))
  await measureToasts(recorder, spec('提示卡'))
  await measureConfirm(recorder, spec('確認視窗').locator('.in').first())
  await measureFields(recorder, spec('輸入框').locator('.fld'))
  // 設計規範頁沒有的：在手機原型裡操作出來
  await page.locator('#modeT').setChecked(theme === 'dark')
  await measureTabs(recorder, page)
  await measureStates(recorder, page)
  await measureSelect(recorder, page)
  await measureActionSheet(recorder, page)
  // 最後量：切到別張故事卡會關掉動作選單
  await measureAccountForm(recorder, page)
  await page.close()
  return recorder.measured
}

const browser = await chromium.launch({ args: BROWSER_ARGS })
try {
  const [light, dark] = await Promise.all([measure(browser, 'light'), measure(browser, 'dark')])
  await writeFile(new URL('prototype.json', import.meta.url), `${JSON.stringify({ version, light, dark }, null, 2)}\n`)
} finally {
  await browser.close()
}

/**
 * 從原型量出每個元件的尺寸與顏色，存成 prototype.json（design-match.spec.ts 的基準）。
 * 原型改了才需要重跑：在原型頁面另存 HTML，執行
 *   node e2e/design/measure-prototype.ts <HTML 路徑> <原型版本>
 */
import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium, type Browser } from '@playwright/test'
import { createRecorder, recordSheetEdges, recordStateBox, recordToast, type Theme } from './look.ts'

const [htmlPath, version] = process.argv.slice(2)
if (!htmlPath || !version) throw new Error('用法：node e2e/design/measure-prototype.ts <HTML 路徑> <原型版本>')

async function measure(browser: Browser, theme: Theme) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 2, reducedMotion: 'reduce' })
  await page.goto(pathToFileURL(resolve(htmlPath ?? '')).href, { waitUntil: 'domcontentloaded' })
  const recorder = createRecorder()
  const { look, gap } = recorder

  // 設計規範頁的元件：依標題找，每個元件有淺色、深色各一格
  const spec = (title: string) =>
    page.locator(`#dg-cs h4:text-is("${title}") ~ .two`).first().locator(`[data-t=${theme}]`)

  const buttons = spec('按鈕')
  await look('主要按鈕', 'control', buttons.locator('.btn').first())
  await look('次要按鈕', 'control', buttons.locator('.btn.ghost'))
  await look('刪除按鈕', 'control', buttons.locator('.btn.danger'))
  await look('純文字按鈕', 'control', buttons.locator('.ib'))
  await look('卡片', 'box', spec('清單與標籤').locator('.cd'))
  delete recorder.measured.looks['卡片']?.height

  const toastNames = ['成功', '一般＋說明', '錯誤', '錯誤＋說明', '帶按鈕', '帶按鈕（紅）', '帶按鈕＋說明']
  for (const [index, name] of toastNames.entries()) {
    const card = spec('提示卡').locator('.toast').nth(index)
    await recordToast(recorder, `提示卡 ${name}`, {
      card,
      title: card.locator('b'),
      description: name.includes('說明') ? card.locator('.ds') : undefined,
      button: name.includes('按鈕') ? card.locator('.ta') : undefined,
      close: index > 1 ? card.locator('.tx svg') : undefined,
    })
  }

  const confirm = spec('確認視窗').locator('.in').first()
  const [cancel, remove] = [confirm.locator('.btn.ghost'), confirm.locator('.btn.danger')]
  await look('確認視窗／標題', 'text', confirm.locator('h3'))
  await look('確認視窗／說明', 'text', confirm.locator('p'))
  await look('確認視窗／取消', 'control', cancel)
  await look('確認視窗／刪除', 'control', remove)
  await recordSheetEdges(recorder, '確認視窗', confirm, confirm.locator('h3'), remove)
  await gap('確認視窗：標題到說明', [confirm.locator('h3'), 'bottom'], [confirm.locator('p'), 'top'])
  await gap('確認視窗：說明到按鈕', [confirm.locator('p'), 'bottom'], [cancel, 'top'])
  await gap('確認視窗：兩顆按鈕之間', [cancel, 'right'], [remove, 'left'])

  const fields = spec('輸入框').locator('.fld')
  const label = fields.first().locator('span')
  const invalid = fields.nth(2)
  await look('欄位標籤', 'text', label)
  await look('輸入框', 'control', fields.first().locator('input'))
  await look('輸入框（聚焦）', 'control', fields.nth(1).locator('input'))
  await look('輸入框（錯誤）', 'control', invalid.locator('input'))
  await look('錯誤文字', 'text', invalid.locator('.ferr'))
  await gap('標籤到輸入框', [label, 'bottom'], [fields.first().locator('input'), 'top'])
  await gap('輸入框到錯誤文字', [invalid.locator('input'), 'bottom'], [invalid.locator('.ferr'), 'top'])
  await gap('欄位之間', [fields.first().locator('input'), 'bottom'], [fields.nth(1).locator('span'), 'top'])

  // 設計規範頁沒有的：在手機原型裡操作出來
  await page.locator('#modeT').setChecked(theme === 'dark')
  const screen = page.locator('#scr')
  const tabs = page.locator('#tabs')
  await look('頁面標題', 'text', screen.locator('.hd h2'))
  await look('分頁列', 'box', tabs)
  await look('分頁（選取）', 'text', tabs.locator('button.on .tl'))
  await look('分頁（未選）', 'text', tabs.locator('button:not(.on) .tl').first())
  await look('分頁／圖示', 'icon', tabs.locator('button.on svg'))
  await gap('分頁列：上緣到圖示', [tabs, 'top'], [tabs.locator('button.on svg'), 'top'])

  for (const [value, name] of [
    ['empty', '沒有資料'],
    ['err', '載入失敗'],
  ] as const) {
    await page.selectOption('#dsT', value)
    const card = screen.locator('.stbox')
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
  await look('骨架', 'box', screen.locator('.sk').first())
  delete recorder.measured.looks['骨架']?.height
  await page.selectOption('#dsT', 'ok')

  await page.locator('#map [data-id="2.4"]').click()
  await screen.getByRole('button', { name: '新增交易或轉帳' }).click()
  const sheet = page.locator('#sheetW .in')
  const rows = sheet.locator('.act-r')
  await look('底部視窗遮罩', 'box', page.locator('#sheetW .sheet'))
  delete recorder.measured.looks['底部視窗遮罩']?.height
  await look('底部視窗', 'box', sheet)
  delete recorder.measured.looks['底部視窗']?.height
  await look('動作選單／列', 'box', rows.first())
  await look('動作選單／列標題', 'text', rows.first().locator('b'))
  await look('動作選單／列說明', 'text', rows.first().locator('small'))
  await look('動作選單／箭頭', 'icon', rows.first().locator('svg'))
  await look('動作選單／取消', 'control', sheet.locator('.btn.ghost'))
  await recordSheetEdges(recorder, '動作選單', sheet, sheet.locator('h3'), sheet.locator('.btn.ghost'))
  await gap('動作選單：標題到第一列', [sheet.locator('h3'), 'bottom'], [rows.first(), 'top'])
  await gap('動作選單：列到取消', [rows.last(), 'bottom'], [sheet.locator('.btn.ghost'), 'top'])

  await page.close()
  return recorder.measured
}

const browser = await chromium.launch()
try {
  const [light, dark] = await Promise.all([measure(browser, 'light'), measure(browser, 'dark')])
  await writeFile(new URL('prototype.json', import.meta.url), `${JSON.stringify({ version, light, dark }, null, 2)}\n`)
} finally {
  await browser.close()
}

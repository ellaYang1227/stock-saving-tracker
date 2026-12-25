import type { Locator } from '@playwright/test'

/**
 * 要比對的種類：
 * box 外框（高度、底色、上下框線、圓角、陰影）、text 文字（字級、粗細、行高、字距、顏色、光暈）、
 * control 按鈕與欄位（外框＋左右內距、字級、粗細、顏色）、icon 圖示（寬高、顏色）
 */
export type Kind = 'box' | 'text' | 'control' | 'icon'
export type Look = Record<string, string | number>
/** 一個主題量到的結果：looks 是元件的樣子，gaps 是元件之間的距離（px） */
export type Measured = { looks: Record<string, Look>; gaps: Record<string, number> }
export type Theme = 'light' | 'dark'

/** 用真的 2 倍像素畫，1.5px 的框才不會被算成 1px */
export const BROWSER_ARGS = ['--force-device-scale-factor=2']

/** 提示卡的種類，順序和原型設計規範〈提示卡〉的圖相同 */
export const TOASTS = [
  { name: '成功', hasDescription: false, hasButton: false, hasClose: false },
  { name: '一般＋說明', hasDescription: true, hasButton: false, hasClose: false },
  { name: '錯誤', hasDescription: false, hasButton: false, hasClose: true },
  { name: '錯誤＋說明', hasDescription: true, hasButton: false, hasClose: true },
  { name: '帶按鈕', hasDescription: false, hasButton: true, hasClose: true },
  { name: '帶按鈕（紅）', hasDescription: false, hasButton: true, hasClose: true },
  { name: '帶按鈕＋說明', hasDescription: true, hasButton: true, hasClose: true },
  { name: '帶按鈕＋說明（紅）', hasDescription: true, hasButton: true, hasClose: true },
]

/** 在瀏覽器裡讀出元件實際畫出來的樣子；原型與 App 用同一套量法，寫法不同但畫面相同時結果一樣 */
function readLook(element: Element, { kind, pseudo }: { kind: Kind; pseudo?: string }): Look {
  const style = getComputedStyle(element, pseudo)
  const { width, height } = element.getBoundingClientRect()
  const round = (value: string | number) => Math.round(Number.parseFloat(String(value)) * 10) / 10
  // 色碼、color-mix、漸層裡的顏色寫法不同，統一成 rgba；瀏覽器算完只剩 rgb() 與 color(srgb) 兩種
  const toRgba = (color: string) => {
    const [r = 0, g = 0, b = 0, a = 1] = (color.replace('srgb', '').match(/[\d.e-]+/g) ?? []).map(Number)
    const scale = color.startsWith('color(srgb') ? 255 : 1
    if (scale === 1 && !color.startsWith('rgb')) throw new Error(`沒處理過的顏色寫法：${color}`)
    if (a === 0) return 'none'
    return `rgba(${[r, g, b].map((channel) => Math.round(channel * scale)).join(',')},${Math.round(a * 100)}%)`
  }
  const colorPattern = /(?:rgba?|color|oklab|oklch)\([^()]*\)/g
  const colorsIn = (text: string) => (text.match(colorPattern) ?? []).map(toRgba).join(' ') || 'none'
  const shadows = style.boxShadow
    .replace(colorPattern, toRgba)
    .split(/,\s*(?=rgba|none )/)
    .filter((shadow) => !shadow.startsWith('none'))
    .join(' + ')

  // 透明的框看不到，當成沒有框；有漸層時框會透出漸層，照樣算
  const readBorder = (width: string, color: string) => {
    const isVisible = round(width) > 0 && (toRgba(color) !== 'none' || style.backgroundImage !== 'none')
    return { width: isVisible ? round(width) : 0, color: isVisible ? toRgba(color) : 'none' }
  }
  const [borderTop, borderBottom] = [
    readBorder(style.borderTopWidth, style.borderTopColor),
    readBorder(style.borderBottomWidth, style.borderBottomColor),
  ]

  const text: Look = { fontSize: round(style.fontSize), fontWeight: style.fontWeight, color: toRgba(style.color) }
  const gradient = colorsIn(style.backgroundImage)
  // 不透明的漸層會蓋住底色，底色寫什麼都看不到
  const isCovered = gradient !== 'none' && gradient.split(' ').every((color) => color.endsWith(',100%)'))
  const radius = round(style.borderTopLeftRadius) * (style.borderTopLeftRadius.endsWith('%') ? height / 100 : 1)
  const box: Look = {
    height: round(height),
    background: isCovered ? 'none' : toRgba(style.backgroundColor),
    gradient,
    borderWidth: borderTop.width,
    borderColor: borderTop.color,
    borderBottomWidth: borderBottom.width,
    borderBottomColor: borderBottom.color,
    // 超過一半高就是全圓，50% 和 999px 畫出來一樣
    radius: radius > 0 && radius >= height / 2 ? 999 : radius,
    shadow: shadows || 'none',
  }
  // 沒有另外設定字距時是 normal
  const letterSpacing = style.letterSpacing === 'normal' ? 'normal' : `${round(style.letterSpacing)}px`
  if (kind === 'text') return { ...text, lineHeight: round(style.lineHeight), letterSpacing, textShadow: style.textShadow.replace(colorPattern, toRgba) }
  if (kind === 'icon') return { width: round(width), height: round(height), color: toRgba(style.color) }
  if (kind === 'box') return box
  return { ...box, ...text, paddingLeft: round(style.paddingLeft), paddingRight: round(style.paddingRight) }
}

type Side = 'top' | 'bottom' | 'left' | 'right'

/** 收集一個主題的量測結果 */
export function createRecorder() {
  const measured: Measured = { looks: {}, gaps: {} }
  const edge = async (locator: Locator, side: Side) => {
    const box = await locator.boundingBox()
    if (!box) throw new Error(`量不到位置：${locator.toString()}`)
    return { top: box.y, bottom: box.y + box.height, left: box.x, right: box.x + box.width }[side]
  }
  return {
    measured,
    look: async (name: string, kind: Kind, locator: Locator, pseudo?: string) => {
      measured.looks[name] = await locator.evaluate(readLook, { kind, pseudo }, { timeout: 5000 })
    },
    /** 從 from 的一邊量到 to 的一邊 */
    gap: async (name: string, from: [Locator, Side], to: [Locator, Side]) => {
      measured.gaps[name] = Math.round(((await edge(...to)) - (await edge(...from))) * 10) / 10
    },
  }
}

export type Recorder = ReturnType<typeof createRecorder>

/** 提示卡：原型與 App 的結構相同，差在怎麼找到標題、說明、按鈕 */
export async function recordToast(
  { look, gap }: Recorder,
  name: string,
  { card, title, description, button, close }: Record<'card' | 'title', Locator> &
    Partial<Record<'description' | 'button' | 'close', Locator>>,
) {
  const icon = card.locator('> svg')
  await look(name, 'box', card)
  await look(`${name}／圖示`, 'icon', icon)
  await look(`${name}／標題`, 'text', title)
  await gap(`${name}：左框到圖示`, [card, 'left'], [icon, 'left'])
  await gap(`${name}：圖示到標題`, [icon, 'right'], [title, 'left'])
  await gap(`${name}：上緣到標題`, [card, 'top'], [title, 'top'])
  if (description) await look(`${name}／說明`, 'text', description)
  if (button) {
    await look(`${name}／按鈕`, 'control', button)
    await gap(`${name}：上緣到按鈕`, [card, 'top'], [button, 'top'])
  }
  if (close) {
    await look(`${name}／關閉圖示`, 'icon', close)
    await gap(`${name}：關閉圖示到右框`, [close, 'right'], [card, 'right'])
    if (button) await gap(`${name}：按鈕到關閉圖示`, [button, 'right'], [close, 'left'])
  }
}

/** 底部視窗的內容：標題與最後一個按鈕到視窗邊緣的距離；上緣從框線內側算起 */
export async function recordSheetEdges(
  { gap, measured }: Recorder,
  name: string,
  sheet: Locator,
  title: Locator,
  last: Locator,
) {
  const topGap = `${name}：上緣到標題`
  await gap(topGap, [sheet, 'top'], [title, 'top'])
  measured.gaps[topGap] = (measured.gaps[topGap] ?? 0) - (await sheet.evaluate((element) => element.clientTop))
  await gap(`${name}：左緣到標題`, [sheet, 'left'], [title, 'left'])
  await gap(`${name}：按鈕到下緣`, [last, 'bottom'], [sheet, 'bottom'])
}

/** 失敗、沒有資料的說明卡 */
export async function recordStateBox(
  { look, gap }: Recorder,
  name: string,
  parts: Record<'card' | 'badge' | 'icon' | 'title' | 'description' | 'button', Locator>,
) {
  await look(name, 'box', parts.card)
  await look(`${name}／圖示底`, 'box', parts.badge)
  await look(`${name}／圖示`, 'icon', parts.icon)
  await look(`${name}／標題`, 'text', parts.title)
  await look(`${name}／說明`, 'text', parts.description)
  await look(`${name}／按鈕`, 'control', parts.button)
  await gap(`${name}：上緣到圖示底`, [parts.card, 'top'], [parts.badge, 'top'])
  await gap(`${name}：圖示底到標題`, [parts.badge, 'bottom'], [parts.title, 'top'])
  await gap(`${name}：標題到說明`, [parts.title, 'bottom'], [parts.description, 'top'])
  await gap(`${name}：說明到按鈕`, [parts.description, 'bottom'], [parts.button, 'top'])
}

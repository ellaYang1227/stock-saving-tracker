import type { TwAccountValues, UsAccountValues } from '@/features/accounts/schema'

// 編輯時只儲存改過的欄位，不蓋掉別的裝置剛存的內容；重新讀取後，沒動過的欄位跟著更新
// （https://github.com/ellaYang1227/stock-saving-tracker/issues/67〈已確認〉Q23～Q26、Q28）

/** 要儲存的欄位：市場加上那個市場改過的欄位 */
export type AccountChanges =
  | ({ market: 'TW' } & Partial<TwAccountValues>)
  | ({ market: 'US' } & Partial<UsAccountValues>)

/** 送出後沒收到結果的欄位：資料庫可能已經存了，改回原值也算改過 */
export type UnconfirmedKeys = ReadonlySet<string>

const NONE: UnconfirmedKeys = new Set()

/** 外幣交割的點差一定是 0，所以交割幣別和換匯點差當成一組，改了其中一個就兩個都算（Q24） */
const SETTLEMENT_KEYS = ['settlement_currency', 'fx_spread']

/** 外幣交割時點差藏起來、不會用到 */
const isSpreadHidden = (values: object) => 'settlement_currency' in values && values.settlement_currency === 'USD'

/** 和 base 不同的欄位；values 可以是輸入框的文字，也可以是驗證後的值 */
function getChangedKeys<T extends object>(base: T, values: T, unconfirmed: UnconfirmedKeys): Set<keyof T> {
  // 藏起來的點差留著之前填的數字，不算改過
  const ignoresSpread = isSpreadHidden(values)
  const isChanged = (key: keyof T) =>
    unconfirmed.has(String(key)) || (values[key] !== base[key] && !(ignoresSpread && key === 'fx_spread'))
  const keys = Object.keys(values) as (keyof T)[]
  const isSettlementChanged = keys.some((key) => SETTLEMENT_KEYS.includes(String(key)) && isChanged(key))
  return new Set(
    keys.filter((key) => isChanged(key) || (isSettlementChanged && SETTLEMENT_KEYS.includes(String(key)))),
  )
}

function pick<T extends object>(values: T, isPicked: (key: keyof T) => boolean): Partial<T> {
  const picked: Partial<T> = {}
  for (const key of Object.keys(values) as (keyof T)[]) {
    if (isPicked(key)) picked[key] = values[key]
  }
  return picked
}

function pickChanged<T extends object>(base: T, values: T, unconfirmed: UnconfirmedKeys): Partial<T> {
  const changedKeys = getChangedKeys(base, values, unconfirmed)
  return pick(values, (key) => changedKeys.has(key))
}

/** base 是畫面上次同步的內容（剛打開或重新讀取時），不是送出當下資料庫的內容 */
export function getTwChanges(base: TwAccountValues, values: TwAccountValues, unconfirmed = NONE): AccountChanges {
  return { market: 'TW', ...pickChanged(base, values, unconfirmed) }
}

export function getUsChanges(base: UsAccountValues, values: UsAccountValues, unconfirmed = NONE): AccountChanges {
  return { market: 'US', ...pickChanged(base, values, unconfirmed) }
}

/** 重新讀取後要換掉的欄位：沒動過、而且最新內容和畫面不同的；current 是畫面上的內容 */
export function getFieldUpdates<T extends object>(base: T, current: T, latest: T, unconfirmed = NONE): Partial<T> {
  const changedKeys = getChangedKeys(base, current, unconfirmed)
  // 前後都是外幣交割時，最新內容沒有真的點差：保留使用者之前填的，切回台幣交割時還在（Q28）
  const keepsSpread = isSpreadHidden(current) && isSpreadHidden(latest)
  return pick(
    latest,
    (key) => !changedKeys.has(key) && latest[key] !== current[key] && !(keepsSpread && key === 'fx_spread'),
  )
}

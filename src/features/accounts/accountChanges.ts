import type { TwAccountValues, UsAccountValues } from '@/features/accounts/schema'

// 編輯時只儲存改過的欄位，不蓋掉別的裝置剛存的內容
// （https://github.com/ellaYang1227/stock-saving-tracker/issues/67〈已確認〉Q23）

/** 要儲存的欄位：市場加上那個市場改過的欄位 */
export type AccountChanges =
  | ({ market: 'TW' } & Partial<TwAccountValues>)
  | ({ market: 'US' } & Partial<UsAccountValues>)

function pickChanged<T extends object>(opened: T, values: T): Partial<T> {
  const changed: Partial<T> = {}
  for (const key of Object.keys(values) as (keyof T)[]) {
    if (values[key] !== opened[key]) changed[key] = values[key]
  }
  return changed
}

/** opened 是打開編輯頁時的內容，不是最新的：別的裝置改過的欄位才不會被當成這裡改的 */
export function getTwChanges(opened: TwAccountValues, values: TwAccountValues): AccountChanges {
  return { market: 'TW', ...pickChanged(opened, values) }
}

/** 外幣交割的點差一定是 0，所以交割幣別和換匯點差當成一組，改了其中一個就兩個一起存 */
export function getUsChanges(opened: UsAccountValues, values: UsAccountValues): AccountChanges {
  const changed = pickChanged(opened, values)
  const { settlement_currency, fx_spread } = values
  const isSettlementChanged = 'settlement_currency' in changed || 'fx_spread' in changed
  return { market: 'US', ...changed, ...(isSettlementChanged && { settlement_currency, fx_spread }) }
}

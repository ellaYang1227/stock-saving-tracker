import type { TwAccountValues, UsAccountValues } from '@/features/accounts/schema'

type AccountInfo = {
  id: string
  /** 有交易或股利紀錄；有紀錄的帳戶不能刪除 */
  hasRecords: boolean
}

export type TwAccount = AccountInfo & { market: 'TW' } & TwAccountValues
export type UsAccount = AccountInfo & { market: 'US' } & UsAccountValues
export type BrokerAccount = TwAccount | UsAccount

export const isTwAccount = (account: BrokerAccount): account is TwAccount => account.market === 'TW'
export const isUsAccount = (account: BrokerAccount): account is UsAccount => account.market === 'US'

// 儲存或刪除後先照資料庫的規則更新畫面上的清單，不用等重新讀取；真正的規則由資料庫的 trigger 執行
// （supabase/migrations/20261225080000_add_broker_account_fees.sql）

/**
 * 新增的排在最後，編輯的留在原位；是預設時，取消同市場原本的預設。
 * saved 是資料庫回傳的內容，不是預設就代表同市場的預設是別的帳戶；清單還沒有那一個時不猜，等重新讀取
 */
export function withSavedAccount(accounts: BrokerAccount[], saved: BrokerAccount): BrokerAccount[] {
  const others = accounts.map((account) =>
    saved.is_default && account.market === saved.market ? { ...account, is_default: false } : account,
  )
  const isEdit = accounts.some(({ id }) => id === saved.id)
  return isEdit ? others.map((account) => (account.id === saved.id ? saved : account)) : [...others, saved]
}

/** 刪掉的是預設時，由同市場最早新增的接手 */
export function withoutAccount(accounts: BrokerAccount[], id: string): BrokerAccount[] {
  const deleted = accounts.find((account) => account.id === id)
  const rest = accounts.filter((account) => account !== deleted)
  if (!deleted?.is_default) return rest
  const next = rest.find(({ market }) => market === deleted.market)
  return rest.map((account) => (account === next ? { ...account, is_default: true } : account))
}

/**
 * 沒有交易、股利紀錄的帳戶能不能刪除：預設帳戶要先改設另一個；美股只剩一個時例外，誤建時可以刪掉
 * （https://github.com/ellaYang1227/stock-saving-tracker/issues/67〈已確認〉Q21、Q22）
 */
export function canDeleteUnusedAccount(account: BrokerAccount, accounts: BrokerAccount[]) {
  if (!account.is_default) return true
  return isUsAccount(account) && accounts.filter(isUsAccount).length === 1
}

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

/** 台股一定有一個預設：都沒有時由最早新增的接手 */
function ensureDefault(accounts: BrokerAccount[]): BrokerAccount[] {
  const tw = accounts.filter(isTwAccount)
  if (tw.some((account) => account.is_default)) return accounts
  return accounts.map((account) => (account === tw[0] ? { ...tw[0], is_default: true } : account))
}

/** 新增的排在最後，編輯的留在原位；設成預設時取消原本的預設 */
export function withSavedAccount(accounts: BrokerAccount[], saved: BrokerAccount): BrokerAccount[] {
  const isNewDefault = isTwAccount(saved) && saved.is_default
  const others = accounts.map((account) =>
    isNewDefault && isTwAccount(account) ? { ...account, is_default: false } : account,
  )
  const isEdit = accounts.some(({ id }) => id === saved.id)
  return ensureDefault(isEdit ? others.map((account) => (account.id === saved.id ? saved : account)) : [...others, saved])
}

export function withoutAccount(accounts: BrokerAccount[], id: string): BrokerAccount[] {
  return ensureDefault(accounts.filter((account) => account.id !== id))
}

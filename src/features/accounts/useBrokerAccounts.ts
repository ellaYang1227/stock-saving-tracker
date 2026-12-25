import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  withoutAccount,
  withSavedAccount,
  type BrokerAccount,
  type TwAccount,
  type UsAccount,
} from '@/features/accounts/accountList'
import { TW_CONSTRAINTS, US_CONSTRAINTS, type TwAccountValues, type UsAccountValues } from '@/features/accounts/schema'
import type { TablesInsert } from '@/lib/database.types'
import { assertAffected, throwFormError } from '@/lib/dbErrors'
import { supabase } from '@/lib/supabase'

/** 還沒存的帳戶：市場加上那個市場的欄位 */
export type AccountDraft = ({ market: 'TW' } & TwAccountValues) | ({ market: 'US' } & UsAccountValues)

// 帶使用者 id：在別的分頁換人登入時，不會看到前一個人的快取
const accountsKey = (userId: string) => ['broker-accounts', userId]

const accountsTable = () => {
  if (!supabase) throw new Error('沒有設定 Supabase')
  return supabase.from('broker_accounts')
}

const constraintsOf = (market: BrokerAccount['market']) => (market === 'TW' ? TW_CONSTRAINTS : US_CONSTRAINTS)

/** 依新增時間排列，舊的在前；交易、股利各讀一筆 id，只用來知道有沒有紀錄 */
async function fetchAccounts(): Promise<BrokerAccount[]> {
  const { data, error } = await accountsTable()
    .select('*, transactions(id), dividends(id)')
    .order('created_at')
    .order('id')
    .limit(1, { referencedTable: 'transactions' })
    .limit(1, { referencedTable: 'dividends' })
  if (error) throw new Error(`讀取券商帳戶失敗（${error.code}）`)
  return data.map(
    ({ transactions, dividends, ...account }) =>
      // 資料庫的 broker_accounts_market_fields_check 保證自己市場的欄位都有值，產生的型別看不出來
      ({ ...account, hasRecords: transactions.length > 0 || dividends.length > 0 }) as TwAccount | UsAccount,
  )
}

/** 台股欄位在資料庫有預設值，美股帳戶要明確寫 null */
const NO_TW_FIELDS = {
  lot_discount: null,
  odd_lot_discount: null,
  lot_min_fee: null,
  odd_lot_min_fee: null,
  recurring_fee: null,
  dividend_remittance_fee: null,
  rebate_method: null,
}

async function insertAccount(draft: AccountDraft) {
  const row: TablesInsert<'broker_accounts'> = draft.market === 'TW' ? draft : { ...NO_TW_FIELDS, ...draft }
  const { data, error } = await accountsTable().insert(row).select('id').single()
  if (error) throwFormError(error, constraintsOf(draft.market))
  return data.id
}

async function updateAccount(id: string, { market, ...values }: AccountDraft) {
  const { data, error } = await accountsTable().update(values).eq('id', id).select('id')
  if (error) throwFormError(error, constraintsOf(market))
  assertAffected(data)
}

async function deleteAccount(id: string) {
  const { data, error } = await accountsTable().delete().eq('id', id).select('id')
  if (error) throw new Error(`刪除券商帳戶失敗（${error.code}）`)
  assertAffected(data)
}

export function useBrokerAccounts(userId: string) {
  return useQuery({ queryKey: accountsKey(userId), queryFn: fetchAccounts })
}

/** 新增、編輯、刪除：成功後先更新畫面上的清單，再到背景重新讀取；失敗時丟出錯誤 */
export function useBrokerAccountActions(userId: string) {
  const queryClient = useQueryClient()
  const queryKey = accountsKey(userId)

  const updateList = async (change: (accounts: BrokerAccount[]) => BrokerAccount[]) => {
    // 儲存前就開始的讀取可能帶著舊資料回來，先取消
    await queryClient.cancelQueries({ queryKey })
    queryClient.setQueryData<BrokerAccount[]>(queryKey, (accounts) => accounts && change(accounts))
    void queryClient.invalidateQueries({ queryKey })
  }

  return {
    create: async (draft: AccountDraft) => {
      const id = await insertAccount(draft)
      await updateList((accounts) => withSavedAccount(accounts, { ...draft, id, hasRecords: false }))
    },
    update: async ({ id, hasRecords }: BrokerAccount, draft: AccountDraft) => {
      await updateAccount(id, draft)
      await updateList((accounts) => withSavedAccount(accounts, { ...draft, id, hasRecords }))
    },
    remove: async (id: string) => {
      try {
        await deleteAccount(id)
      } catch (error) {
        // 可能是剛有了交易紀錄，重新讀取後畫面會改顯示不能刪除的說明
        void queryClient.invalidateQueries({ queryKey })
        throw error
      }
      await updateList((accounts) => withoutAccount(accounts, id))
    },
  }
}

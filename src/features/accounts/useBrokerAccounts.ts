import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { AccountChanges } from '@/features/accounts/accountChanges'
import {
  withoutAccount,
  withSavedAccount,
  type BrokerAccount,
  type TwAccount,
  type UsAccount,
} from '@/features/accounts/accountList'
import { TW_CONSTRAINTS, US_CONSTRAINTS, type TwAccountValues, type UsAccountValues } from '@/features/accounts/schema'
import type { Tables, TablesInsert } from '@/lib/database.types'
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

/** 讀取與寫入都回傳這些欄位；交易、股利只讀 id，用來知道有沒有紀錄 */
const ACCOUNT_COLUMNS = '*, transactions(id), dividends(id)'

type AccountRow = Tables<'broker_accounts'> & { transactions: unknown[]; dividends: unknown[] }

// 資料庫的 broker_accounts_market_fields_check 保證自己市場的欄位都有值，產生的型別看不出來
const toAccount = ({ transactions, dividends, ...account }: AccountRow) =>
  ({ ...account, hasRecords: transactions.length > 0 || dividends.length > 0 }) as TwAccount | UsAccount

/** 依新增時間排列，舊的在前；交易、股利各讀一筆就夠 */
async function fetchAccounts(): Promise<BrokerAccount[]> {
  const { data, error } = await accountsTable()
    .select(ACCOUNT_COLUMNS)
    .order('created_at')
    .order('id')
    .limit(1, { referencedTable: 'transactions' })
    .limit(1, { referencedTable: 'dividends' })
  if (error) throw new Error(`讀取券商帳戶失敗（${error.code}）`)
  return data.map(toAccount)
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
  const { data, error } = await accountsTable().insert(row).select(ACCOUNT_COLUMNS).single()
  if (error) throwFormError(error, constraintsOf(draft.market))
  return toAccount(data)
}

/**
 * 只寫入改過的欄位，回傳資料庫的最新內容（含別的裝置改過的欄位）。
 * 沒有改任何欄位時只讀取，確認帳戶還在；已經被刪除時和寫入一樣回 0 筆，由呼叫的地方當成失敗
 */
async function updateAccount(id: string, { market, ...changes }: AccountChanges) {
  const hasChanges = Object.keys(changes).length > 0
  const table = accountsTable()
  const { data, error } = await (hasChanges
    ? table.update(changes).eq('id', id).select(ACCOUNT_COLUMNS)
    : table.select(ACCOUNT_COLUMNS).eq('id', id)
  )
    .limit(1, { referencedTable: 'transactions' })
    .limit(1, { referencedTable: 'dividends' })
  if (error) throwFormError(error, constraintsOf(market))
  return data.map(toAccount)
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
      const saved = await insertAccount(draft)
      await updateList((accounts) => withSavedAccount(accounts, saved))
    },
    /** 回傳資料庫的最新內容 */
    update: async (id: string, changes: AccountChanges): Promise<BrokerAccount> => {
      const saved = await updateAccount(id, changes).catch((error: unknown) => {
        // 可能已經存了，只是沒收到回應；重新讀取後畫面會照資料庫的內容更新
        void queryClient.invalidateQueries({ queryKey })
        throw error
      })
      // 0 筆（例如已在別處刪除）不重新讀取：讀到帳戶不在會馬上離開這一頁，錯誤提示卡跟著消失，看起來像存好了
      assertAffected(saved)
      await updateList((accounts) => withSavedAccount(accounts, saved[0]))
      return saved[0]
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

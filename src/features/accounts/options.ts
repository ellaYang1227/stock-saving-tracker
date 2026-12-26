import type { TwAccountValues, UsAccountValues } from '@/features/accounts/schema'

// 選項的文字：表單的分段切換與設定頁的清單共用

type Labels<T extends string> = Record<T, string>

export const MARKET_LABELS: Labels<'TW' | 'US'> = { TW: '台股', US: '美股' }
export const REBATE_METHOD_LABELS: Labels<TwAccountValues['rebate_method']> = { instant: '當下扣', monthly: '月底退' }
export const US_ACCOUNT_TYPE_LABELS: Labels<UsAccountValues['us_account_type']> = {
  sub_brokerage: '複委託',
  overseas: '海外券商',
}
export const SETTLEMENT_LABELS: Labels<UsAccountValues['settlement_currency']> = { TWD: '台幣交割', USD: '外幣交割' }

/** 照 labels 的順序轉成分段切換的選項 */
export const toOptions = <T extends string>(labels: Labels<T>) =>
  (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }))

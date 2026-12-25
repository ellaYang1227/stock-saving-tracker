import { describe, expect, it } from 'vitest'
import {
  isTwAccount,
  withoutAccount,
  withSavedAccount,
  type BrokerAccount,
  type TwAccount,
} from '@/features/accounts/accountList'
import { NEW_TW_ACCOUNT, NEW_US_ACCOUNT, twAccountSchema, usAccountSchema } from '@/features/accounts/schema'

const tw = (id: string, isDefault = false): TwAccount => ({
  id,
  market: 'TW',
  hasRecords: false,
  ...twAccountSchema.parse({ ...NEW_TW_ACCOUNT, name: id, is_default: isDefault }),
})
const us = (id: string): BrokerAccount => ({
  id,
  market: 'US',
  hasRecords: false,
  ...usAccountSchema.parse({ ...NEW_US_ACCOUNT, name: id }),
})
/** 依順序列出帳戶，預設的加「*」 */
const summarize = (accounts: BrokerAccount[]) =>
  accounts.map((account) => `${account.id}${isTwAccount(account) && account.is_default ? '*' : ''}`)

describe('儲存或刪除後的帳戶清單', () => {
  it('第一個台股帳戶自動成為預設，美股不會', () => {
    expect(summarize(withSavedAccount([], us('美')))).toEqual(['美'])
    expect(summarize(withSavedAccount([us('美')], tw('甲')))).toEqual(['美', '甲*'])
    expect(summarize(withSavedAccount([tw('甲', true)], tw('乙')))).toEqual(['甲*', '乙'])
  })

  it('設定新的預設時，原本的取消', () => {
    expect(summarize(withSavedAccount([tw('甲', true)], tw('乙', true)))).toEqual(['甲', '乙*'])
    expect(summarize(withSavedAccount([tw('甲'), tw('乙', true)], tw('甲', true)))).toEqual(['甲*', '乙'])
  })

  it('編輯後留在原位，內容換成新的', () => {
    const list = withSavedAccount([tw('甲', true), tw('乙')], { ...tw('甲', true), name: '改名' })
    expect(summarize(list)).toEqual(['甲*', '乙'])
    expect(list[0]?.name).toBe('改名')
  })

  it('刪掉預設帳戶後，由最早新增的台股接手；刪掉其他的不影響', () => {
    expect(summarize(withoutAccount([us('美'), tw('甲'), tw('乙', true), tw('丙')], '乙'))).toEqual(['美', '甲*', '丙'])
    expect(summarize(withoutAccount([tw('甲'), tw('乙', true)], '甲'))).toEqual(['乙*'])
    expect(summarize(withoutAccount([us('美'), tw('甲', true)], '甲'))).toEqual(['美'])
  })
})

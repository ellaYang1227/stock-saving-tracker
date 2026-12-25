import { describe, expect, it } from 'vitest'
import {
  canDeleteUnusedAccount,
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
const us = (id: string, isDefault = false): BrokerAccount => ({
  id,
  market: 'US',
  hasRecords: false,
  ...usAccountSchema.parse({ ...NEW_US_ACCOUNT, name: id, is_default: isDefault }),
})
/** 依順序列出帳戶，預設的加「*」 */
const summarize = (accounts: BrokerAccount[]) =>
  accounts.map((account) => `${account.id}${account.is_default ? '*' : ''}`)

describe('儲存或刪除後的帳戶清單', () => {
  it('新增的排在最後', () => {
    expect(summarize(withSavedAccount([us('美', true)], tw('甲', true)))).toEqual(['美*', '甲*'])
    expect(summarize(withSavedAccount([tw('甲', true)], tw('乙')))).toEqual(['甲*', '乙'])
  })

  it('設定新的預設時，只取消同市場原本的', () => {
    const list = [tw('甲', true), us('美一', true), tw('乙'), us('美二')]
    expect(summarize(withSavedAccount(list, tw('乙', true)))).toEqual(['甲', '美一*', '乙*', '美二'])
    expect(summarize(withSavedAccount(list, us('美二', true)))).toEqual(['甲*', '美一', '乙', '美二*'])
    expect(summarize(withSavedAccount(list, us('美三', true)))).toEqual(['甲*', '美一', '乙', '美二', '美三*'])
  })

  it('編輯後留在原位，內容換成新的', () => {
    const list = withSavedAccount([tw('甲', true), tw('乙')], { ...tw('甲', true), name: '改名' })
    expect(summarize(list)).toEqual(['甲*', '乙'])
    expect(list[0]?.name).toBe('改名')
  })

  it('別的裝置已經換了預設，不把剛存好的帳戶改回預設', () => {
    expect(summarize(withSavedAccount([tw('甲', true), tw('乙')], tw('甲')))).toEqual(['甲', '乙'])
  })

  it('刪掉預設帳戶後，由同市場最早新增的接手；刪掉其他的不影響', () => {
    const list = [us('美一'), tw('甲'), tw('乙', true), us('美二', true), us('美三')]
    expect(summarize(withoutAccount(list, '乙'))).toEqual(['美一', '甲*', '美二*', '美三'])
    expect(summarize(withoutAccount(list, '美二'))).toEqual(['美一*', '甲', '乙*', '美三'])
    expect(summarize(withoutAccount(list, '甲'))).toEqual(['美一', '乙*', '美二*', '美三'])
    expect(summarize(withoutAccount([us('美'), tw('甲', true)], '甲'))).toEqual(['美'])
  })
})

describe('沒有紀錄的帳戶能不能刪除', () => {
  it.each([
    ['台股非預設', tw('乙'), [tw('甲', true), tw('乙')], true],
    ['台股預設', tw('甲', true), [tw('甲', true), tw('乙')], false],
    ['台股只剩一個', tw('甲', true), [tw('甲', true), us('美', true)], false],
    ['美股非預設', us('美二'), [us('美一', true), us('美二')], true],
    ['美股預設', us('美一', true), [us('美一', true), us('美二')], false],
    ['美股只剩一個', us('美一', true), [us('美一', true), tw('甲', true), tw('乙')], true],
  ])('%s', (_title, account, accounts, expected) => {
    expect(canDeleteUnusedAccount(account, accounts)).toBe(expected)
  })
})

import { describe, expect, it } from 'vitest'
import { getTwChanges, getUsChanges } from '@/features/accounts/accountChanges'
import { NEW_TW_ACCOUNT, NEW_US_ACCOUNT, twAccountSchema, usAccountSchema } from '@/features/accounts/schema'

const TW = twAccountSchema.parse({ ...NEW_TW_ACCOUNT, name: '元大證券', is_default: true })
const US = usAccountSchema.parse({ ...NEW_US_ACCOUNT, name: '永豐美股', is_default: true })
const US_FOREIGN = usAccountSchema.parse({ ...NEW_US_ACCOUNT, name: '永豐美股', settlement_currency: 'USD' })

describe('台股帳戶改過的欄位', () => {
  it('沒改時只有市場', () => {
    expect(getTwChanges(TW, { ...TW })).toEqual({ market: 'TW' })
  })

  it('只列出改過的欄位，改成 0 或關掉也算', () => {
    expect(getTwChanges(TW, { ...TW, name: '國泰證券' })).toEqual({ market: 'TW', name: '國泰證券' })
    expect(getTwChanges(TW, { ...TW, lot_min_fee: 0, is_default: false })).toEqual({
      market: 'TW',
      lot_min_fee: 0,
      is_default: false,
    })
  })

  it('寫法不同但存進去相同的不算改過', () => {
    const values = twAccountSchema.parse({ ...NEW_TW_ACCOUNT, name: ' 元大證券 ', lot_discount: '6.0', is_default: true })
    expect(getTwChanges(TW, values)).toEqual({ market: 'TW' })
  })
})

describe('美股帳戶改過的欄位', () => {
  it('沒改交割幣別與換匯點差時，兩個都不列', () => {
    expect(getUsChanges(US, { ...US })).toEqual({ market: 'US' })
    expect(getUsChanges(US, { ...US, us_fee_rate: 0.3 })).toEqual({ market: 'US', us_fee_rate: 0.3 })
  })

  it('只改換匯點差，交割幣別一起存', () => {
    const values = usAccountSchema.parse({ ...NEW_US_ACCOUNT, name: '永豐美股', is_default: true, fx_spread: '0.05' })
    expect(getUsChanges(US, values)).toEqual({ market: 'US', settlement_currency: 'TWD', fx_spread: 0.05 })
  })

  it('改交割幣別，換匯點差一起存；點差剛好沒變也一樣', () => {
    expect(getUsChanges(US, { ...US, settlement_currency: 'USD', fx_spread: 0 })).toEqual({
      market: 'US',
      settlement_currency: 'USD',
      fx_spread: 0,
    })
    expect(getUsChanges(US_FOREIGN, { ...US_FOREIGN, settlement_currency: 'TWD' })).toEqual({
      market: 'US',
      settlement_currency: 'TWD',
      fx_spread: 0,
    })
  })
})

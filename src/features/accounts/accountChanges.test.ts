import { describe, expect, it } from 'vitest'
import { getFieldUpdates, getTwChanges, getUsChanges } from '@/features/accounts/accountChanges'
import {
  NEW_TW_ACCOUNT,
  NEW_US_ACCOUNT,
  twAccountSchema,
  usAccountSchema,
  type UsAccountInput,
} from '@/features/accounts/schema'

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

describe('沒收到儲存結果的欄位', () => {
  it('改回原值也算改過，其他沒改的不算', () => {
    expect(getTwChanges(TW, { ...TW }, new Set(['market', 'lot_discount']))).toEqual({ market: 'TW', lot_discount: 6 })
  })

  it('交割幣別或換匯點差其中一個沒收到結果，兩個一起存', () => {
    expect(getUsChanges(US, { ...US }, new Set(['fx_spread']))).toEqual({
      market: 'US',
      settlement_currency: 'TWD',
      fx_spread: 0.03,
    })
  })
})

describe('重新讀取後要換掉的欄位', () => {
  const TW_INPUT = { ...NEW_TW_ACCOUNT, name: '元大證券' }
  const US_INPUT = { ...NEW_US_ACCOUNT, name: '永豐美股' }
  const US_FOREIGN_INPUT: UsAccountInput = { ...US_INPUT, settlement_currency: 'USD', fx_spread: '0.03' }

  it('內容沒變時不換', () => {
    expect(getFieldUpdates(TW_INPUT, { ...TW_INPUT }, { ...TW_INPUT })).toEqual({})
  })

  it('沒動過的換成最新，改過的（包括輸入到一半的）保留', () => {
    const current = { ...TW_INPUT, lot_discount: '6.' }
    const latest = { ...TW_INPUT, lot_discount: '3', lot_min_fee: '28', is_default: true }
    expect(getFieldUpdates(TW_INPUT, current, latest)).toEqual({ lot_min_fee: '28', is_default: true })
  })

  it('沒收到儲存結果的欄位，改回原值也保留', () => {
    const latest = { ...TW_INPUT, lot_discount: '3', lot_min_fee: '28' }
    expect(getFieldUpdates(TW_INPUT, { ...TW_INPUT }, latest, new Set(['lot_discount']))).toEqual({ lot_min_fee: '28' })
  })

  it('交割幣別和換匯點差都沒動過時一起換', () => {
    const base = { ...US_INPUT, fx_spread: '0.05' }
    expect(getFieldUpdates(base, { ...base }, US_FOREIGN_INPUT)).toEqual({
      settlement_currency: 'USD',
      fx_spread: '0.03',
    })
  })

  it('動過交割幣別或換匯點差其中一個，兩個都保留', () => {
    const latest = { ...US_FOREIGN_INPUT, us_fee_rate: '0.3' }
    expect(getFieldUpdates(US_INPUT, { ...US_INPUT, fx_spread: '0.08' }, latest)).toEqual({ us_fee_rate: '0.3' })
    expect(
      getFieldUpdates(US_FOREIGN_INPUT, { ...US_FOREIGN_INPUT, settlement_currency: 'TWD' }, {
        ...US_INPUT,
        fx_spread: '0.05',
      }),
    ).toEqual({})
  })

  it('前後都是外幣交割時，保留之前填的點差，其他欄位照常更新', () => {
    const current = { ...US_FOREIGN_INPUT, fx_spread: '0.08' }
    expect(getFieldUpdates(US_FOREIGN_INPUT, current, { ...US_FOREIGN_INPUT, us_fee_rate: '0.3' })).toEqual({
      us_fee_rate: '0.3',
    })
  })

  it('改成台幣交割填了點差、又改回外幣交割，算沒動過', () => {
    const latest = { ...US_INPUT, fx_spread: '0.05' }
    expect(getFieldUpdates(US_FOREIGN_INPUT, { ...US_FOREIGN_INPUT, fx_spread: '0.08' }, latest)).toEqual({
      settlement_currency: 'TWD',
      fx_spread: '0.05',
    })
  })
})

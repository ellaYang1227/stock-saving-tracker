import { describe, expect, it } from 'vitest'
import {
  NEW_TW_ACCOUNT,
  NEW_US_ACCOUNT,
  twAccountSchema,
  usAccountSchema,
  type TwAccountInput,
  type UsAccountInput,
} from '@/features/accounts/schema'

/** 第一個錯誤訊息，畫面上顯示的就是它；沒有錯誤時是 undefined */
const twError = (values: Partial<TwAccountInput>) =>
  twAccountSchema.safeParse({ ...NEW_TW_ACCOUNT, name: '元大證券', ...values }).error?.issues[0]?.message
const usError = (values: Partial<Omit<UsAccountInput, 'settlement_currency'>>) =>
  usAccountSchema.safeParse({ ...NEW_US_ACCOUNT, name: 'Firstrade', ...values }).error?.issues[0]?.message

describe('帳戶名稱', () => {
  it.each([
    ['', '請輸入帳戶名稱'],
    ['  　', '請輸入帳戶名稱'],
    ['字'.repeat(21), '帳戶名稱最多 20 字'],
    ['字'.repeat(20), undefined],
    // 表情符號算 1 個字，和資料庫相同
    ['😀'.repeat(20), undefined],
    ['😀'.repeat(21), '帳戶名稱最多 20 字'],
  ])('「%s」→ %s', (name, message) => {
    expect(twError({ name })).toBe(message)
    expect(usError({ name })).toBe(message)
  })

  it('存進去的名稱去掉前後空白', () => {
    expect(twAccountSchema.parse({ ...NEW_TW_ACCOUNT, name: ' 元大證券　' }).name).toBe('元大證券')
  })
})

describe('台股欄位', () => {
  it.each([
    ['0', '折數要大於 0'],
    ['-1', '折數要大於 0'],
    ['10.1', '折數最多 10 折'],
    ['2.855', '小數最多 2 位'],
    ['', '請輸入整股折扣'],
    ['六', '請輸入數字'],
    ['1e1', '請輸入數字'],
    ['0x5', '請輸入數字'],
    ['9'.repeat(400), '請輸入數字'],
    ['10', undefined],
    ['0.01', undefined],
    // 乘 100 會有浮點誤差的值
    ['1.15', undefined],
    ['2.85', undefined],
  ])('折扣填「%s」→ %s', (lot_discount, message) => {
    expect(twError({ lot_discount })).toBe(message)
  })

  it.each([
    ['-1', '不能小於 0'],
    ['-1.5', '不能小於 0'],
    ['1.5', '只能填整數'],
    ['', '請輸入股利匯費'],
    ['0', undefined],
  ])('費用填「%s」→ %s', (dividend_remittance_fee, message) => {
    expect(twError({ dividend_remittance_fee })).toBe(message)
  })
})

describe('美股欄位', () => {
  it.each([
    ['-0.01', '不能小於 0'],
    ['0.255', '小數最多 2 位'],
    ['', '請輸入換匯點差'],
    ['0', undefined],
    ['0.03', undefined],
  ])('換匯點差填「%s」→ %s', (fx_spread, message) => {
    expect(usError({ fx_spread })).toBe(message)
  })

  it('外幣交割時不檢查藏起來的換匯點差，一律存 0', () => {
    const values = { ...NEW_US_ACCOUNT, name: 'Firstrade', settlement_currency: 'USD' as const, fx_spread: '-1' }
    expect(usAccountSchema.parse(values).fx_spread).toBe(0)
  })
})

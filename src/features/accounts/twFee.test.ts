import { describe, expect, it } from 'vitest'
import { calculateTwFee } from '@/features/accounts/twFee'

const RULE = {
  lot_discount: 6,
  odd_lot_discount: 6,
  lot_min_fee: 20,
  odd_lot_min_fee: 1,
  recurring_fee: 1,
  rebate_method: 'instant',
} as const

/** 當下扣：先收的就是實付的，沒有退還 */
const instant = (fee: number) => ({ fee, charged: fee, rebate: 0 })

describe('台股手續費', () => {
  it('整股：成交金額 × 0.1425% × 折數，無條件捨去到元', () => {
    // 1000 × 100 × 0.1425% × 0.6 = 85.5
    expect(calculateTwFee(RULE, { shares: 1000, price: 100 })).toEqual(instant(85))
  })

  it('整股低於最低手續費時收最低手續費', () => {
    // 1000 × 20 × 0.1425% × 0.6 = 17.1
    expect(calculateTwFee(RULE, { shares: 1000, price: 20 })).toEqual(instant(20))
  })

  it('零股用零股的折扣與最低手續費', () => {
    const rule = { ...RULE, odd_lot_discount: 2.8, odd_lot_min_fee: 5 }
    // 999 × 100 × 0.1425% × 0.28 = 39.86
    expect(calculateTwFee(rule, { shares: 999, price: 100 })).toEqual(instant(39))
    // 10 × 100 × 0.1425% × 0.28 = 0.399
    expect(calculateTwFee(rule, { shares: 10, price: 100 })).toEqual(instant(5))
  })

  it('同時有整股與零股時拆開計算再相加，各自捨去、各自套用最低手續費', () => {
    // 整股 2000 × 50：85.5 → 85；零股 500 × 50 × 0.1425% × 0.6 = 21.375 → 21
    expect(calculateTwFee(RULE, { shares: 2500, price: 50 })).toEqual(instant(106))
    // 整股 1000 × 10：8.55 → 最低 20；零股 1 × 10：0.00855 → 最低 1
    expect(calculateTwFee(RULE, { shares: 1001, price: 10 })).toEqual(instant(21))
  })

  it('沒有零股（或沒有整股）的那一部分不收最低手續費', () => {
    const free = { ...RULE, lot_min_fee: 0 }
    expect(calculateTwFee({ ...free, odd_lot_min_fee: 99 }, { shares: 1000, price: 100 }).fee).toBe(85)
    expect(calculateTwFee({ ...RULE, lot_min_fee: 99 }, { shares: 1, price: 100 }).fee).toBe(1)
    expect(calculateTwFee(RULE, { shares: 0, price: 100 })).toEqual(instant(0))
  })

  it('先捨去到元再和最低手續費比較', () => {
    // 1000 × 24 × 0.1425% × 0.6 = 20.52 → 20，和最低 20 相同
    expect(calculateTwFee(RULE, { shares: 1000, price: 24 }).fee).toBe(20)
    // 最低手續費 0 元時，不到 1 元就是 0
    expect(calculateTwFee({ ...RULE, odd_lot_min_fee: 0 }, { shares: 1, price: 100 }).fee).toBe(0)
  })

  it('月底退：手續費記折後金額，先收原價，差額是退還金額', () => {
    const rule = { ...RULE, rebate_method: 'monthly' } as const
    // 原價 142.5 → 142，折後 85.5 → 85
    expect(calculateTwFee(rule, { shares: 1000, price: 100 })).toEqual({ fee: 85, charged: 142, rebate: 57 })
    // 整股 142 / 85；零股 500 股：原價 71.25 → 71，折後 42.75 → 42
    expect(calculateTwFee(rule, { shares: 1500, price: 100 })).toEqual({ fee: 127, charged: 213, rebate: 86 })
    // 原價與折後都是最低手續費時沒有退還
    expect(calculateTwFee(rule, { shares: 1000, price: 10 })).toEqual({ fee: 20, charged: 20, rebate: 0 })
  })

  it('定期定額、定期定股收每筆固定金額，不看股數、折扣與折扣方式', () => {
    const rule = { ...RULE, recurring_fee: 3, rebate_method: 'monthly' } as const
    expect(calculateTwFee(rule, { shares: 5000, price: 100, isRecurring: true })).toEqual(instant(3))
  })

  it('剛好整除時不會因為浮點誤差少 1 元', () => {
    const noMinimum = { ...RULE, lot_min_fee: 0, odd_lot_min_fee: 0 }
    const wrong: string[] = []
    // 成交金額 80,000 元的倍數、10 折時手續費一定是 114 元的倍數
    for (let times = 1; times <= 500; times += 1) {
      const { fee } = calculateTwFee({ ...noMinimum, lot_discount: 10 }, { shares: 1000 * times, price: 80 })
      if (fee !== 114 * times) wrong.push(`${times}：${fee}`)
    }
    expect(wrong).toEqual([])
    // 1000 × 57.6 × 0.1425% = 82.08；2.85 折、價格有小數也精確：1000 × 1000.05 × 0.1425% × 0.285 = 406.145
    expect(calculateTwFee({ ...noMinimum, lot_discount: 10 }, { shares: 1000, price: 57.6 }).fee).toBe(82)
    expect(calculateTwFee({ ...noMinimum, lot_discount: 2.85 }, { shares: 1000, price: 1000.05 }).fee).toBe(406)
  })
})

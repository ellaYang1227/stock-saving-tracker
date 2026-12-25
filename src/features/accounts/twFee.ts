import type { TwAccountValues } from '@/features/accounts/schema'

type TwFeeRule = Pick<
  TwAccountValues,
  'lot_discount' | 'odd_lot_discount' | 'lot_min_fee' | 'odd_lot_min_fee' | 'recurring_fee' | 'rebate_method'
>

type TwOrder = {
  /** 股數，整數 */
  shares: number
  /** 成交價（元），最多小數 4 位 */
  price: number
  /** 定期定額、定期定股：用帳戶設定的每筆固定金額 */
  isRecurring?: boolean
}

export type TwFee = {
  /** 記在交易上的手續費（元）；月底退時是最後實付的折後金額 */
  fee: number
  /** 成交當下先收的金額（元）；月底退時是原價，其他和 fee 相同 */
  charged: number
  /** 月底退還的金額（元）；當下扣、定期定額是 0 */
  rebate: number
}

const LOT_SIZE = 1000
const PRICE_SCALE = 10_000
const DISCOUNT_SCALE = 100

/**
 * 牌告費率 0.1425%，無條件捨去到元，再和最低手續費取大的。
 * 換成整數計算：0.1425% × 折數用浮點數會差一點點，捨去後就少 1 元
 */
function calculatePart(shares: number, price: number, discount: number, minFee: number) {
  if (shares === 0) return 0
  const amount = BigInt(shares) * BigInt(Math.round(price * PRICE_SCALE))
  const rate = 1425n * BigInt(Math.round(discount * DISCOUNT_SCALE))
  // 0.1425% = 1425 ÷ 1,000,000；折數 ÷ 10
  const divisor = BigInt(PRICE_SCALE) * 1_000_000n * BigInt(DISCOUNT_SCALE) * 10n
  return Math.max(minFee, Number((amount * rate) / divisor))
}

/** 台股手續費：整股（每 1,000 股）與零股各自計算後相加，規則見 https://github.com/ellaYang1227/stock-saving-tracker/issues/67〈台股手續費計算〉 */
export function calculateTwFee(rule: TwFeeRule, { shares, price, isRecurring = false }: TwOrder): TwFee {
  if (isRecurring) return { fee: rule.recurring_fee, charged: rule.recurring_fee, rebate: 0 }

  const oddShares = shares % LOT_SIZE
  const lotShares = shares - oddShares
  const calculate = (lotDiscount: number, oddLotDiscount: number) =>
    calculatePart(lotShares, price, lotDiscount, rule.lot_min_fee) +
    calculatePart(oddShares, price, oddLotDiscount, rule.odd_lot_min_fee)

  const fee = calculate(rule.lot_discount, rule.odd_lot_discount)
  if (rule.rebate_method === 'instant') return { fee, charged: fee, rebate: 0 }
  // 原價就是 10 折
  const charged = calculate(10, 10)
  return { fee, charged, rebate: charged - fee }
}

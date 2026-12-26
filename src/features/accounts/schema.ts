import type { Path } from 'react-hook-form'
import { z } from 'zod'
import type { ConstraintMap } from '@/lib/dbErrors'

// 券商帳戶的驗證規則；欄位名稱和 broker_accounts 的欄位相同，驗證後可以直接寫入。
// 每條規則對應的資料庫限制見下方的 TW_CONSTRAINTS、US_CONSTRAINTS，改規則時要一起加新的 migration

const NAME_MAX_LENGTH = 20
const NAME_REQUIRED = '請輸入帳戶名稱'
const NAME_TOO_LONG = `帳戶名稱最多 ${NAME_MAX_LENGTH} 字`
const DUPLICATE_NAME = '已經有同名的帳戶'
const NOT_A_NUMBER = '請輸入數字'
const NEGATIVE = '不能小於 0'
const NOT_INTEGER = '只能填整數'
const TOO_MANY_DECIMALS = '小數最多 2 位'
const DISCOUNT_TOO_LOW = '折數要大於 0'
const DISCOUNT_TOO_HIGH = '折數最多 10 折'

// 用字數（不是 JavaScript 的 length）計算，和資料庫的 char_length 相同，表情符號也算 1 個字
const nameField = z
  .string()
  .trim()
  .min(1, NAME_REQUIRED)
  .refine((name) => Array.from(name).length <= NAME_MAX_LENGTH, NAME_TOO_LONG)

const hasAtMostTwoDecimals = (value: number) => Math.round(value * 100) / 100 === value

/** 輸入框的文字轉成數字；清空時顯示錯誤，不當成 0，也不接受 1e3、0x10 這類寫法 */
const numberField = (label: string, rule: z.ZodType<number, number>) =>
  z
    .string()
    .trim()
    .min(1, `請輸入${label}`)
    .regex(/^(-?(\d+\.?\d*|\.\d+))?$/, NOT_A_NUMBER)
    .transform(Number)
    .pipe(rule)

const discount = z
  .number(NOT_A_NUMBER)
  .gt(0, DISCOUNT_TOO_LOW)
  .max(10, DISCOUNT_TOO_HIGH)
  .refine(hasAtMostTwoDecimals, TOO_MANY_DECIMALS)
const wholeAmount = z.number(NOT_A_NUMBER).min(0, NEGATIVE).refine(Number.isInteger, NOT_INTEGER)
const decimalAmount = z.number(NOT_A_NUMBER).min(0, NEGATIVE).refine(hasAtMostTwoDecimals, TOO_MANY_DECIMALS)

export const twAccountSchema = z.object({
  name: nameField,
  lot_discount: numberField('整股折扣', discount),
  odd_lot_discount: numberField('零股折扣', discount),
  lot_min_fee: numberField('整股最低手續費', wholeAmount),
  odd_lot_min_fee: numberField('零股最低手續費', wholeAmount),
  recurring_fee: numberField('定期定額每筆手續費', wholeAmount),
  dividend_remittance_fee: numberField('股利匯費', wholeAmount),
  rebate_method: z.enum(['instant', 'monthly']),
  is_default: z.boolean(),
})

const usAccountBase = z.object({
  name: nameField,
  us_account_type: z.enum(['sub_brokerage', 'overseas']),
  us_fee_rate: numberField('手續費率', decimalAmount),
  us_min_fee: numberField('最低手續費', decimalAmount),
  is_default: z.boolean(),
})

export const usAccountSchema = z.discriminatedUnion('settlement_currency', [
  usAccountBase.extend({ settlement_currency: z.literal('TWD'), fx_spread: numberField('換匯點差', decimalAmount) }),
  // 外幣交割不換匯：欄位藏起來、內容不檢查，一律存 0
  usAccountBase.extend({ settlement_currency: z.literal('USD'), fx_spread: z.string().transform(() => 0) }),
])

export type TwAccountInput = z.input<typeof twAccountSchema>
export type TwAccountValues = z.output<typeof twAccountSchema>
export type UsAccountInput = z.input<typeof usAccountSchema>
export type UsAccountValues = z.output<typeof usAccountSchema>

export const NEW_TW_ACCOUNT: TwAccountInput = {
  name: '',
  lot_discount: '6',
  odd_lot_discount: '6',
  lot_min_fee: '20',
  odd_lot_min_fee: '1',
  recurring_fee: '1',
  dividend_remittance_fee: '10',
  rebate_method: 'instant',
  is_default: false,
}

export const NEW_US_ACCOUNT: UsAccountInput = {
  name: '',
  us_account_type: 'sub_brokerage',
  us_fee_rate: '0.25',
  us_min_fee: '15',
  settlement_currency: 'TWD',
  fx_spread: '0.03',
  is_default: false,
}

// 資料庫限制名稱 → 欄位與錯誤訊息（supabase/migrations/20261225080000_add_broker_account_fees.sql）。
// 一般在送出前就被上面的規則擋下，只有名稱重複要靠資料庫；數值的限制同時管範圍與小數位數，這裡用範圍的訊息。
// 沒列的（市場、選項、預設帳戶）畫面上選不出不合法的值，違反時代表程式有錯，顯示成儲存失敗
const NAME_CONSTRAINTS: ConstraintMap<'name'> = {
  broker_accounts_user_id_name_key: { name: 'name', message: DUPLICATE_NAME },
  broker_accounts_name_required_check: { name: 'name', message: NAME_REQUIRED },
  broker_accounts_name_length_check: { name: 'name', message: NAME_TOO_LONG },
}

export const TW_CONSTRAINTS: ConstraintMap<Path<TwAccountInput>> = {
  ...NAME_CONSTRAINTS,
  broker_accounts_lot_discount_check: { name: 'lot_discount', message: DISCOUNT_TOO_HIGH },
  broker_accounts_odd_lot_discount_check: { name: 'odd_lot_discount', message: DISCOUNT_TOO_HIGH },
  broker_accounts_lot_min_fee_check: { name: 'lot_min_fee', message: NEGATIVE },
  broker_accounts_odd_lot_min_fee_check: { name: 'odd_lot_min_fee', message: NEGATIVE },
  broker_accounts_recurring_fee_check: { name: 'recurring_fee', message: NEGATIVE },
  broker_accounts_dividend_remittance_fee_check: { name: 'dividend_remittance_fee', message: NEGATIVE },
}

export const US_CONSTRAINTS: ConstraintMap<Path<UsAccountInput>> = {
  ...NAME_CONSTRAINTS,
  broker_accounts_us_fee_rate_check: { name: 'us_fee_rate', message: NEGATIVE },
  broker_accounts_us_min_fee_check: { name: 'us_min_fee', message: NEGATIVE },
  broker_accounts_fx_spread_check: { name: 'fx_spread', message: NEGATIVE },
}

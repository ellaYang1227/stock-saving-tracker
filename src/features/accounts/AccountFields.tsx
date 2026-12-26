import { useFormContext, useWatch } from 'react-hook-form'
import { SegmentedField } from '@/components/form/SegmentedField'
import { SwitchField } from '@/components/form/SwitchField'
import { TextField } from '@/components/form/TextField'
import { Note } from '@/features/accounts/Note'
import {
  REBATE_METHOD_LABELS,
  SETTLEMENT_LABELS,
  toOptions,
  US_ACCOUNT_TYPE_LABELS,
} from '@/features/accounts/options'
import { NEW_US_ACCOUNT, type TwAccountInput, type UsAccountInput } from '@/features/accounts/schema'

// 新增頁與編輯頁共用的欄位；要放在 Form 裡

// 兩欄並排；一欄有錯誤訊息時另一欄不跟著往下
const GRID_CLASS = 'grid grid-cols-2 items-start gap-2'

/** 帳戶名稱不設 maxLength：超過 20 字要顯示錯誤，不是直接截掉 */
function NameField({ placeholder }: { placeholder: string }) {
  return <TextField name="name" label="帳戶名稱" required autoComplete="off" placeholder={placeholder} />
}

type AccountFieldsProps = {
  /** 目前的預設帳戶不能直接關掉，只能改設同市場的另一個 */
  isDefaultLocked?: boolean
}

/** 台股、美股各有一個預設帳戶，開關相同 */
function DefaultAccountField({ isDefaultLocked = false }: AccountFieldsProps) {
  return (
    <SwitchField
      name="is_default"
      label="設為預設帳戶"
      lockedOn={isDefaultLocked}
      hint={isDefaultLocked ? '要更換預設帳戶，請到另一個帳戶開啟' : undefined}
    />
  )
}

export function TwAccountFields({ isDefaultLocked }: AccountFieldsProps) {
  return (
    <>
      <NameField placeholder="例如 元大證券" />
      <div className={GRID_CLASS}>
        <NumberField<TwAccountInput> name="lot_discount" label="整股折扣（折）" />
        <NumberField<TwAccountInput> name="odd_lot_discount" label="零股折扣（折）" />
        <NumberField<TwAccountInput> name="lot_min_fee" label="整股最低手續費（元）" isWhole />
        <NumberField<TwAccountInput> name="odd_lot_min_fee" label="零股最低手續費（元）" isWhole />
      </div>
      <div className={GRID_CLASS}>
        <NumberField<TwAccountInput> name="recurring_fee" label="定期定額每筆手續費（元）" isWhole />
        <NumberField<TwAccountInput> name="dividend_remittance_fee" label="股利匯費（元）" isWhole />
      </div>
      <SegmentedField name="rebate_method" label="折扣方式" options={toOptions(REBATE_METHOD_LABELS)} />
      <DefaultAccountField isDefaultLocked={isDefaultLocked} />
      <Note>牌告費率 0.1425%，整股與零股分開計算最低手續費。修改只影響之後的交易。</Note>
    </>
  )
}

export function UsAccountFields({ isDefaultLocked }: AccountFieldsProps) {
  const { getValues, setValue, clearErrors } = useFormContext<UsAccountInput>()
  const settlement = useWatch<UsAccountInput, 'settlement_currency'>({ name: 'settlement_currency' })

  // 點差空白不算填過：切換時就填回預設值，切回台幣交割才會看到；填過的（包括 0、還沒通過驗證的）保留
  // （Ella，2026-12-26，https://github.com/ellaYang1227/stock-saving-tracker/issues/67〈已確認〉Q28）
  const fillBlankSpread = () => {
    if (getValues('fx_spread').trim() !== '') return
    setValue('fx_spread', NEW_US_ACCOUNT.fx_spread, { shouldDirty: true })
    clearErrors('fx_spread')
  }

  return (
    <>
      <NameField placeholder="例如 永豐複委託、Firstrade" />
      <SegmentedField name="us_account_type" label="帳戶類型" options={toOptions(US_ACCOUNT_TYPE_LABELS)} />
      <div className={GRID_CLASS}>
        <NumberField<UsAccountInput> name="us_fee_rate" label="手續費率（%）" />
        <NumberField<UsAccountInput> name="us_min_fee" label="最低手續費（美元）" />
      </div>
      <SegmentedField
        name="settlement_currency"
        label="交割幣別"
        options={toOptions(SETTLEMENT_LABELS)}
        onChange={fillBlankSpread}
      />
      {settlement === 'TWD' && (
        <div className={GRID_CLASS}>
          <NumberField<UsAccountInput> name="fx_spread" label="換匯點差（元）" hint="每 1 美元加幾元" />
        </div>
      )}
      <DefaultAccountField isDefaultLocked={isDefaultLocked} />
      <Note>
        美股以美元記帳；台幣交割時，成本以成交日匯率加上換匯點差換算台幣。費率為示意，請依券商公告設定。
      </Note>
    </>
  )
}

type NumberFieldProps<T> = { name: keyof T & string; label: string; hint?: string; isWhole?: boolean }

/** 數字欄位：手機跳出數字鍵盤，整數的沒有小數點 */
function NumberField<T>({ isWhole = false, ...props }: NumberFieldProps<T>) {
  return <TextField {...props} inputMode={isWhole ? 'numeric' : 'decimal'} autoComplete="off" />
}

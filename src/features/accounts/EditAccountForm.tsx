import { useState, type ReactNode } from 'react'
import type { FieldValues, UseFormReturn } from 'react-hook-form'
import { Form } from '@/components/form/Form'
import { useZodForm } from '@/components/form/useZodForm'
import { ConfirmSheet } from '@/components/sheet/ConfirmSheet'
import { useToast } from '@/components/toast/useToast'
import { Button } from '@/components/ui/Button'
import { TwAccountFields, UsAccountFields } from '@/features/accounts/AccountFields'
import { getTwChanges, getUsChanges, type AccountChanges } from '@/features/accounts/accountChanges'
import type { BrokerAccount, TwAccount, UsAccount } from '@/features/accounts/accountList'
import { Note } from '@/features/accounts/Note'
import {
  NEW_US_ACCOUNT,
  twAccountSchema,
  usAccountSchema,
  type TwAccountInput,
  type UsAccountInput,
} from '@/features/accounts/schema'
import { useAccountEdit } from '@/features/accounts/useAccountEdit'

const toTwInput = (account: TwAccount): TwAccountInput => ({
  name: account.name,
  lot_discount: String(account.lot_discount),
  odd_lot_discount: String(account.odd_lot_discount),
  lot_min_fee: String(account.lot_min_fee),
  odd_lot_min_fee: String(account.odd_lot_min_fee),
  recurring_fee: String(account.recurring_fee),
  dividend_remittance_fee: String(account.dividend_remittance_fee),
  rebate_method: account.rebate_method,
  is_default: account.is_default,
})

const toUsInput = (account: UsAccount): UsAccountInput => ({
  name: account.name,
  us_account_type: account.us_account_type,
  us_fee_rate: String(account.us_fee_rate),
  us_min_fee: String(account.us_min_fee),
  settlement_currency: account.settlement_currency,
  // 外幣交割存的 0 不是使用者填的：先放新增時的預設值，切成台幣交割才會看到；外幣交割儲存時仍是 0（Q28）
  fx_spread: account.settlement_currency === 'USD' ? NEW_US_ACCOUNT.fx_spread : String(account.fx_spread),
  is_default: account.is_default,
})

type EditProps<T extends BrokerAccount> = {
  account: T
  isDefaultLocked: boolean
  /** 儲存並回傳資料庫的最新內容 */
  onSave: (changes: AccountChanges) => Promise<BrokerAccount>
  /** 存好後離開這一頁 */
  onSaved: () => void
  /** 刪除按鈕或不能刪除的說明 */
  children: ReactNode
}

function EditTwAccount({ account, isDefaultLocked, onSave, onSaved, children }: EditProps<TwAccount>) {
  const form = useZodForm(twAccountSchema, toTwInput(account))
  const handleSubmit = useAccountEdit({ form, account, toInput: toTwInput, getChanges: getTwChanges, onSave, onSaved })
  return (
    <EditForm form={form} onSubmit={handleSubmit}>
      <TwAccountFields isDefaultLocked={isDefaultLocked} />
      {children}
    </EditForm>
  )
}

function EditUsAccount({ account, isDefaultLocked, onSave, onSaved, children }: EditProps<UsAccount>) {
  const form = useZodForm(usAccountSchema, toUsInput(account))
  const handleSubmit = useAccountEdit({ form, account, toInput: toUsInput, getChanges: getUsChanges, onSave, onSaved })
  return (
    <EditForm form={form} onSubmit={handleSubmit}>
      <UsAccountFields isDefaultLocked={isDefaultLocked} />
      {children}
    </EditForm>
  )
}

type EditFormProps<TInput extends FieldValues, TOutput extends FieldValues> = {
  form: UseFormReturn<TInput, unknown, TOutput>
  onSubmit: (values: TOutput) => Promise<void>
  children: ReactNode
}

function EditForm<TInput extends FieldValues, TOutput extends FieldValues>(props: EditFormProps<TInput, TOutput>) {
  return <Form {...props} submitLabel="完成" title="券商帳戶" submitPlacement="header" />
}

type EditAccountFormProps = {
  /** 已儲存的內容；剛打開「設為預設帳戶」還沒按「完成」時，仍不算預設帳戶 */
  account: BrokerAccount
  /** 沒有交易、股利紀錄時能不能刪除 */
  canDelete: boolean
  /** 儲存並回傳資料庫的最新內容 */
  onSave: (changes: AccountChanges) => Promise<BrokerAccount>
  /** 存好後離開這一頁 */
  onSaved: () => void
  onDelete: () => Promise<void>
}

/**
 * 編輯券商帳戶：有交易或股利紀錄時不能刪除，改顯示說明；其他不能刪除的（預設帳戶）不顯示刪除，也不說明
 * （https://github.com/ellaYang1227/stock-saving-tracker/issues/67〈已確認〉Q3、Q21、Q22）
 */
export function EditAccountForm({ account, canDelete, onSave, onSaved, onDelete }: EditAccountFormProps) {
  const [isConfirming, setIsConfirming] = useState(false)
  const { show } = useToast()

  const handleDelete = async () => {
    await onDelete()
    show({ kind: 'ok', title: '已刪除帳戶' })
  }

  const renderDelete = () => {
    if (account.hasRecords) return <Note>這個帳戶已有交易或股利紀錄，無法刪除。</Note>
    if (!canDelete) return null
    return (
      <Button variant="danger-text" className="mt-2 w-full" onClick={() => setIsConfirming(true)}>
        刪除這個帳戶
      </Button>
    )
  }

  const editProps = { isDefaultLocked: account.is_default, onSave, onSaved }

  return (
    <>
      {account.market === 'TW' ? (
        <EditTwAccount account={account} {...editProps}>
          {renderDelete()}
        </EditTwAccount>
      ) : (
        <EditUsAccount account={account} {...editProps}>
          {renderDelete()}
        </EditUsAccount>
      )}
      {isConfirming && (
        <ConfirmSheet
          title="刪除這個帳戶？"
          description="帳戶刪除後無法復原。這個帳戶沒有交易紀錄，不影響其他資料。"
          errorTitle="無法刪除帳戶"
          errorDescription="請稍後再試"
          onConfirm={handleDelete}
          onClose={() => setIsConfirming(false)}
        />
      )}
    </>
  )
}

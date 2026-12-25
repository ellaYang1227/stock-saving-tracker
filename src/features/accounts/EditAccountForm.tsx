import { useState, type ReactNode } from 'react'
import type { FieldValues, UseFormReturn } from 'react-hook-form'
import { Form } from '@/components/form/Form'
import { useZodForm } from '@/components/form/useZodForm'
import { ConfirmSheet } from '@/components/sheet/ConfirmSheet'
import { useToast } from '@/components/toast/useToast'
import { Button } from '@/components/ui/Button'
import { TwAccountFields, UsAccountFields } from '@/features/accounts/AccountFields'
import type { BrokerAccount, TwAccount, UsAccount } from '@/features/accounts/accountList'
import { Note } from '@/features/accounts/Note'
import {
  twAccountSchema,
  usAccountSchema,
  type TwAccountInput,
  type UsAccountInput,
} from '@/features/accounts/schema'
import type { AccountDraft } from '@/features/accounts/useBrokerAccounts'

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
  fx_spread: String(account.fx_spread),
})

type EditProps<T extends BrokerAccount> = {
  account: T
  onSave: (draft: AccountDraft) => Promise<void>
  /** 刪除按鈕或不能刪除的說明 */
  children: ReactNode
}

function EditTwAccount({ account, onSave, children }: EditProps<TwAccount>) {
  const form = useZodForm(twAccountSchema, toTwInput(account))
  return (
    <EditForm form={form} onSubmit={(values) => onSave({ market: 'TW', ...values })}>
      <TwAccountFields isDefaultLocked={account.is_default} />
      {children}
    </EditForm>
  )
}

function EditUsAccount({ account, onSave, children }: EditProps<UsAccount>) {
  const form = useZodForm(usAccountSchema, toUsInput(account))
  return (
    <EditForm form={form} onSubmit={(values) => onSave({ market: 'US', ...values })}>
      <UsAccountFields />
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
  account: BrokerAccount
  /** 台股只剩一個帳戶時不能刪除 */
  canDelete: boolean
  onSave: (draft: AccountDraft) => Promise<void>
  onDelete: () => Promise<void>
}

/** 編輯券商帳戶：有交易或股利紀錄時不能刪除，改顯示說明 */
export function EditAccountForm({ account, canDelete, onSave, onDelete }: EditAccountFormProps) {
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

  return (
    <>
      {account.market === 'TW' ? (
        <EditTwAccount account={account} onSave={onSave}>
          {renderDelete()}
        </EditTwAccount>
      ) : (
        <EditUsAccount account={account} onSave={onSave}>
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

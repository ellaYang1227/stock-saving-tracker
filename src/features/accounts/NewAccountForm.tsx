import { useState } from 'react'
import type { FieldValues, UseFormReturn } from 'react-hook-form'
import { Form } from '@/components/form/Form'
import { useZodForm } from '@/components/form/useZodForm'
import { useToast } from '@/components/toast/useToast'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { TwAccountFields, UsAccountFields } from '@/features/accounts/AccountFields'
import type { BrokerAccount } from '@/features/accounts/accountList'
import { MARKET_LABELS, toOptions } from '@/features/accounts/options'
import { NEW_TW_ACCOUNT, NEW_US_ACCOUNT, twAccountSchema, usAccountSchema } from '@/features/accounts/schema'
import { useBrokerAccountActions, type AccountDraft } from '@/features/accounts/useBrokerAccounts'
import { useGoBack } from '@/lib/useGoBack'
import { useUnsavedChanges } from '@/lib/useUnsavedChanges'

/** 新增券商帳戶：台股、美股各有一份表單，切換時兩邊填的內容各自保留，只儲存目前選的 */
export function NewAccountForm({ userId }: { userId: string }) {
  const [market, setMarket] = useState<BrokerAccount['market']>('TW')
  const twForm = useZodForm(twAccountSchema, NEW_TW_ACCOUNT)
  const usForm = useZodForm(usAccountSchema, NEW_US_ACCOUNT)
  const { create } = useBrokerAccountActions(userId)
  const { show } = useToast()
  const goBack = useGoBack('/settings')
  // Form 只看得到目前選的那份，另一份有內容時也算還沒儲存
  useUnsavedChanges(twForm.formState.isDirty || usForm.formState.isDirty)

  const save = async (draft: AccountDraft) => {
    await create(draft)
    goBack()
    show({ kind: 'ok', title: '已新增券商帳戶' })
  }

  const renderForm = <TInput extends FieldValues, TOutput extends FieldValues>(
    form: UseFormReturn<TInput, unknown, TOutput>,
    onSubmit: (values: TOutput) => Promise<void>,
  ) => (
    <Form form={form} onSubmit={onSubmit} submitLabel="儲存" title="新增券商帳戶" onCancel={goBack}>
      <SegmentedControl label="市場" options={toOptions(MARKET_LABELS)} value={market} onChange={setMarket} />
      {market === 'TW' ? <TwAccountFields /> : <UsAccountFields />}
    </Form>
  )

  return market === 'TW'
    ? renderForm(twForm, (values) => save({ market: 'TW', ...values }))
    : renderForm(usForm, (values) => save({ market: 'US', ...values }))
}

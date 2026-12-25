import { useEffect, useRef } from 'react'
import type { FieldValues, UseFormReturn } from 'react-hook-form'
import { getFieldUpdates, type AccountChanges, type UnconfirmedKeys } from '@/features/accounts/accountChanges'
import { isFieldSubmitError } from '@/lib/submitError'

type UseAccountEditOptions<TInput extends FieldValues, TOutput extends FieldValues, TAccount extends TOutput> = {
  form: UseFormReturn<TInput, unknown, TOutput>
  /** 最新的帳戶內容，會隨背景重新讀取更新 */
  account: TAccount
  toInput: (account: TAccount) => TInput
  getChanges: (base: TOutput, values: TOutput, unconfirmed: UnconfirmedKeys) => AccountChanges
  onSave: (changes: AccountChanges) => Promise<void>
}

/**
 * 編輯帳戶：重新讀取後，沒動過的欄位跟著更新、改過的保留；回傳的送出函式只儲存改過的欄位
 * （https://github.com/ellaYang1227/stock-saving-tracker/issues/67〈已確認〉Q23～Q25）
 */
export function useAccountEdit<TInput extends FieldValues, TOutput extends FieldValues, TAccount extends TOutput>({
  form,
  account,
  toInput,
  getChanges,
  onSave,
}: UseAccountEditOptions<TInput, TOutput, TAccount>) {
  // 畫面上次同步的內容，用來判斷改過哪些欄位
  const baseRef = useRef(account)
  const unconfirmedRef = useRef<UnconfirmedKeys>(new Set())
  const isSavedRef = useRef(false)
  const { isSubmitting } = form.formState

  // 不用 reset（keepDirtyValues）：它不知道交割幣別和點差是一組，也不知道哪些欄位還沒收到儲存結果。
  // 送出中與存好後不動畫面；送出失敗時 isSubmitting 變回 false，會再補同步
  useEffect(() => {
    if (isSubmitting || isSavedRef.current || account === baseRef.current) return
    const latest = toInput(account)
    form.setValues(getFieldUpdates(toInput(baseRef.current), form.getValues(), latest, unconfirmedRef.current))
    form.resetDefaultValues(latest)
    baseRef.current = account
  }, [account, form, isSubmitting, toInput])

  return async (values: TOutput) => {
    const changes = getChanges(baseRef.current, values, unconfirmedRef.current)
    try {
      await onSave(changes)
      isSavedRef.current = true
    } catch (error) {
      // 欄位錯誤是資料庫明確擋下的，沒有存進去；其他失敗（例如回應斷線）可能已經存了
      if (!isFieldSubmitError(error)) {
        // 預設開關除外：目前的預設不能直接關掉，保留「關」沒有意義，照重新讀取的結果顯示
        const sentKeys = Object.keys(changes).filter((key) => key !== 'is_default')
        unconfirmedRef.current = new Set([...unconfirmedRef.current, ...sentKeys])
      }
      throw error
    }
  }
}

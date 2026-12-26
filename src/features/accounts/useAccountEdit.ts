import { useEffect, useRef } from 'react'
import type { FieldValues, UseFormReturn } from 'react-hook-form'
import { getFieldUpdates, type AccountChanges, type UnconfirmedKeys } from '@/features/accounts/accountChanges'
import { ExplainedSubmitError, isFieldSubmitError } from '@/lib/submitError'

type AccountValues = FieldValues & { is_default: boolean }

type UseAccountEditOptions<TInput extends FieldValues, TOutput extends AccountValues, TAccount extends TOutput> = {
  form: UseFormReturn<TInput, unknown, TOutput>
  /** 最新的帳戶內容，會隨背景重新讀取更新 */
  account: TAccount
  toInput: (account: TAccount) => TInput
  getChanges: (base: TOutput, values: TOutput, unconfirmed: UnconfirmedKeys) => AccountChanges
  /** 儲存並回傳資料庫的最新內容 */
  onSave: (changes: AccountChanges) => Promise<{ is_default: boolean }>
  /** 存好後離開這一頁 */
  onSaved: () => void
}

/**
 * 編輯帳戶：重新讀取後，沒動過的欄位跟著更新、改過的保留；回傳的送出函式只儲存改過的欄位
 * （https://github.com/ellaYang1227/stock-saving-tracker/issues/67〈已確認〉Q23～Q26）
 */
export function useAccountEdit<TInput extends FieldValues, TOutput extends AccountValues, TAccount extends TOutput>({
  form,
  account,
  toInput,
  getChanges,
  onSave,
  onSaved,
}: UseAccountEditOptions<TInput, TOutput, TAccount>) {
  // 畫面上次同步的內容，用來判斷改過哪些欄位
  const baseRef = useRef(account)
  const unconfirmedRef = useRef<UnconfirmedKeys>(new Set())
  // 送出過「設為預設帳戶」但沒收到結果：可能其實已經是預設
  const isDefaultUnconfirmedRef = useRef(false)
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
    // 讀到「不是預設」時不清掉：可能是送出中、存好之前讀到的舊內容
    if (account.is_default) isDefaultUnconfirmedRef.current = false
  }, [account, form, isSubmitting, toInput])

  const save = async (changes: AccountChanges) => {
    try {
      return await onSave(changes)
    } catch (error) {
      // 欄位錯誤是資料庫明確擋下的，沒有存進去；其他失敗（例如回應斷線）可能已經存了
      if (!isFieldSubmitError(error)) {
        // 預設開關除外：目前的預設不能直接關掉，保留「關」沒有意義，照重新讀取的結果顯示
        const sentKeys = Object.keys(changes).filter((key) => key !== 'is_default')
        unconfirmedRef.current = new Set([...unconfirmedRef.current, ...sentKeys])
        if (changes.is_default) isDefaultUnconfirmedRef.current = true
      }
      throw error
    }
  }

  return async (values: TOutput) => {
    const saved = await save(getChanges(baseRef.current, values, unconfirmedRef.current))
    unconfirmedRef.current = new Set()
    // 上次其實已經設為預設，不能直接關掉：當成失敗留在原頁，開關會跟著最新內容變回「開」。
    // 只在這一頁送出過時才檢查；別的裝置設為預設、這一頁沒動過開關時照常離開
    if (isDefaultUnconfirmedRef.current && !values.is_default && saved.is_default) {
      throw new ExplainedSubmitError('這個帳戶已經是預設帳戶。要更換，請到另一個帳戶開啟。')
    }
    isSavedRef.current = true
    onSaved()
  }
}

import { useId, useRef, useState, type FormEvent, type RefObject } from 'react'
import type { FieldValues, Path, UseFormReturn } from 'react-hook-form'
import { useToast } from '@/components/toast/useToast'
import { logError } from '@/lib/logError'
import { ExplainedSubmitError, isFieldSubmitError } from '@/lib/submitError'

type UseFormSubmitOptions<TInput extends FieldValues, TOutput extends FieldValues> = {
  form: UseFormReturn<TInput, unknown, TOutput>
  onSubmit: (values: TOutput) => Promise<void>
  submitLabel: string
  formRef: RefObject<HTMLFormElement | null>
  submitRef: RefObject<HTMLButtonElement | null>
  /** 對不到欄位的錯誤改由 Form 顯示在表單內，不用提示卡 */
  showErrorInForm: boolean
  /** 成功後會離開這一頁：從存好到真的換頁之間再按一次，也不會重複送出 */
  leavesOnSuccess: boolean
}

export type SubmitError = { title: string; description: string }

/**
 * Form 的送出流程：擋重複送出、焦點先移到送出按鈕；
 * 對得到欄位的錯誤顯示在欄位下方並聚焦，其他錯誤記錄下來並顯示錯誤提示卡（或回傳 submitError 給 Form 顯示在表單內）
 */
export function useFormSubmit<TInput extends FieldValues, TOutput extends FieldValues>({
  form,
  onSubmit,
  submitLabel,
  formRef,
  submitRef,
  showErrorInForm,
  leavesOnSuccess,
}: UseFormSubmitOptions<TInput, TOutput>) {
  const { show } = useToast()
  // 同一個表單的錯誤提示卡共用一個 id：再次失敗時換掉前一張，不會疊在一起
  const errorToastId = useId()
  const [submitError, setSubmitError] = useState<SubmitError | null>(null)
  // 不靠 render 當下的 isSubmitting：很快按兩次時兩次都可能讀到 false
  const isBusyRef = useRef(false)

  // 表單裡真的有這個欄位才算對得到；對不到時改顯示錯誤提示卡，不會什麼都沒發生
  const isFieldName = (name: string): name is Path<TInput> =>
    formRef.current?.querySelector(`[name="${CSS.escape(name)}"]`) != null

  // 等欄位解除停用後才能聚焦
  const focusFirstError = (triesLeft = 20) => {
    window.setTimeout(() => {
      const fieldset = formRef.current?.querySelector('fieldset')
      if (fieldset?.disabled && triesLeft > 0) {
        focusFirstError(triesLeft - 1)
        return
      }
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
    }, 0)
  }

  const submitValues = async (values: TOutput) => {
    try {
      await onSubmit(values)
      // 存好後以目前的內容為準，不再算「還沒儲存」；頁內表單留在原頁時才不會一直擋著更新
      form.reset(form.getValues())
      return false
    } catch (error) {
      if (!isFieldSubmitError(error)) throw error
      const fieldErrors = error.fieldErrors.filter(({ name }) => isFieldName(name))
      if (fieldErrors.length !== error.fieldErrors.length) throw error
      for (const { name, message } of fieldErrors) {
        if (isFieldName(name)) form.setError(name, { type: 'server', message })
      }
      return true
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isBusyRef.current) return
    isBusyRef.current = true
    setSubmitError(null)
    // 欄位停用前先把焦點移到送出按鈕，否則焦點會掉到 body
    submitRef.current?.focus()
    let hasFieldError = false
    let isSaved = false
    try {
      await form.handleSubmit(
        async (values) => {
          hasFieldError = await submitValues(values)
          isSaved = !hasFieldError
        },
        () => {
          hasFieldError = true
        },
      )(event)
    } catch (error) {
      logError('表單送出失敗', error)
      const message = {
        title: '無法儲存',
        description:
          error instanceof ExplainedSubmitError
            ? error.message
            : `網路不穩或伺服器暫時沒有回應。你填的內容都還在，請再按一次${submitLabel}。`,
      }
      if (showErrorInForm) setSubmitError(message)
      else show({ id: errorToastId, kind: 'err', ...message })
    } finally {
      isBusyRef.current = isSaved && leavesOnSuccess
    }
    if (hasFieldError) focusFirstError()
  }

  return { handleSubmit, submitError }
}

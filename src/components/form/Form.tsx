import { useRef, type FormEvent, type ReactNode } from 'react'
import { FormProvider, type FieldValues, type Path, type UseFormReturn } from 'react-hook-form'
import { FieldSubmitError } from '@/components/form/submitError'
import { useToast } from '@/components/toast/useToast'
import { Button } from '@/components/ui/Button'

type FormProps<TInput extends FieldValues, TOutput extends FieldValues> = {
  form: UseFormReturn<TInput, unknown, TOutput>
  /** 丟出 FieldSubmitError 會顯示在欄位下方；其他錯誤顯示錯誤提示卡，內容保留可以再送一次 */
  onSubmit: (values: TOutput) => Promise<void>
  submitLabel: string
  /** 欄位與送出以外的按鈕（取消、刪除），送出中會一起停用 */
  children: ReactNode
  className?: string
}

/** 共用表單：送出中整個停用、擋重複送出，焦點留在送出按鈕；失敗時焦點移到第一個出錯的欄位 */
export function Form<TInput extends FieldValues, TOutput extends FieldValues>({
  form,
  onSubmit,
  submitLabel,
  children,
  className = '',
}: FormProps<TInput, TOutput>) {
  const { show } = useToast()
  const formRef = useRef<HTMLFormElement>(null)
  const submitRef = useRef<HTMLButtonElement>(null)
  // 不靠 render 當下的 isSubmitting：很快按兩次時兩次都可能讀到 false
  const isBusyRef = useRef(false)
  const { isSubmitting } = form.formState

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

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isBusyRef.current) return
    isBusyRef.current = true
    // 欄位停用前先把焦點移到送出按鈕，否則焦點會掉到 body
    submitRef.current?.focus()
    let hasFieldError = false
    try {
      await form.handleSubmit(
        async (values) => {
          try {
            await onSubmit(values)
          } catch (error) {
            if (!(error instanceof FieldSubmitError)) throw error
            hasFieldError = true
            for (const { name, message } of error.fieldErrors) {
              form.setError(name as Path<TInput>, { type: 'server', message })
            }
          }
        },
        () => {
          hasFieldError = true
        },
      )(event)
    } catch {
      show({
        kind: 'err',
        title: '無法儲存',
        description: `網路不穩或伺服器暫時沒有回應。你填的內容都還在，請再按一次${submitLabel}。`,
      })
    } finally {
      isBusyRef.current = false
    }
    if (hasFieldError) focusFirstError()
  }

  return (
    <FormProvider {...form}>
      <form ref={formRef} noValidate className={className} onSubmit={(event) => void handleSubmit(event)}>
        <fieldset disabled={isSubmitting} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
          {children}
        </fieldset>
        <Button ref={submitRef} type="submit" className="mt-3 w-full" busy={isSubmitting}>
          {submitLabel}
        </Button>
      </form>
    </FormProvider>
  )
}

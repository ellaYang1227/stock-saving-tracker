import { useEffect, useId, useRef, type ReactNode } from 'react'
import { FormProvider, type FieldValues, type UseFormReturn } from 'react-hook-form'
import { useFormSubmit } from '@/components/form/useFormSubmit'
import { Button } from '@/components/ui/Button'
import { setUnsavedChanges } from '@/lib/unsavedChanges'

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
  const formRef = useRef<HTMLFormElement>(null)
  const submitRef = useRef<HTMLButtonElement>(null)
  const handleSubmit = useFormSubmit({ form, onSubmit, submitLabel, formRef, submitRef })
  const { isSubmitting, isDirty } = form.formState
  // 讓「有新版本」知道這個視窗有還沒儲存的內容，別的視窗更新時才不會被重新整理
  const unsavedKey = useId()
  useEffect(() => {
    setUnsavedChanges(unsavedKey, isDirty)
    return () => setUnsavedChanges(unsavedKey, false)
  }, [unsavedKey, isDirty])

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

import { useEffect, useId, useRef, type ReactNode } from 'react'
import { FormProvider, type FieldValues, type UseFormReturn } from 'react-hook-form'
import { useFormSubmit, type SubmitError } from '@/components/form/useFormSubmit'
import { NoticeCard } from '@/components/toast/NoticeCard'
import { Button } from '@/components/ui/Button'
import { setUnsavedChanges } from '@/lib/unsavedChanges'

type FormProps<TInput extends FieldValues, TOutput extends FieldValues> = {
  form: UseFormReturn<TInput, unknown, TOutput>
  /** 丟出 FieldSubmitError 會顯示在欄位下方；其他錯誤顯示錯誤提示卡（或表單內的錯誤卡），內容保留可以再送一次 */
  onSubmit: (values: TOutput) => Promise<void>
  submitLabel: string
  /**
   * 送出錯誤顯示在表單內、送出按鈕正上方，不用畫面下方的提示卡。
   * 放在底部視窗裡的表單要開：視窗的遮罩會蓋住提示卡，也點不到、唸不到
   */
  showErrorInForm?: boolean
  /** 有給時在送出按鈕左邊並排「取消」，送出中停用 */
  onCancel?: () => void
  /** 欄位與其他按鈕（例如刪除），送出中會一起停用 */
  children: ReactNode
  className?: string
}

/** 共用表單：送出中整個停用、擋重複送出，焦點留在送出按鈕；失敗時焦點移到第一個出錯的欄位 */
export function Form<TInput extends FieldValues, TOutput extends FieldValues>({
  form,
  onSubmit,
  submitLabel,
  showErrorInForm = false,
  onCancel,
  children,
  className = '',
}: FormProps<TInput, TOutput>) {
  const formRef = useRef<HTMLFormElement>(null)
  const submitRef = useRef<HTMLButtonElement>(null)
  const { handleSubmit, submitError } = useFormSubmit({
    form,
    onSubmit,
    submitLabel,
    formRef,
    submitRef,
    showErrorInForm,
  })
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
        {submitError && <SubmitErrorCard error={submitError} />}
        <div className={`mt-3 grid gap-2 ${onCancel ? 'grid-cols-2' : ''}`}>
          {onCancel && (
            <Button variant="secondary" disabled={isSubmitting} onClick={onCancel}>
              取消
            </Button>
          )}
          <Button ref={submitRef} type="submit" busy={isSubmitting}>
            {submitLabel}
          </Button>
        </div>
      </form>
    </FormProvider>
  )
}

/** 每次失敗都重新掛上、把焦點移過來，報讀軟體才會再唸一次 */
function SubmitErrorCard({ error }: { error: SubmitError }) {
  const cardRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    cardRef.current?.focus()
  }, [])
  return <NoticeCard ref={cardRef} kind="err" title={error.title} description={error.description} focusable />
}

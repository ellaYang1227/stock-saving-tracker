import { useEffect, useRef, type ReactNode, type RefObject } from 'react'
import { FormProvider, type FieldValues, type UseFormReturn } from 'react-hook-form'
import { useFormSubmit, type SubmitError } from '@/components/form/useFormSubmit'
import { NoticeCard } from '@/components/toast/NoticeCard'
import { Button, TextButton } from '@/components/ui/Button'
import { ChevronLeftIcon } from '@/components/ui/Icons'
import { SubpageHeader } from '@/components/ui/PageTitle'
import { useUnsavedChanges } from '@/lib/useUnsavedChanges'

type FormProps<TInput extends FieldValues, TOutput extends FieldValues> = {
  form: UseFormReturn<TInput, unknown, TOutput>
  /** 丟出 FieldSubmitError 會顯示在欄位下方；ExplainedSubmitError 用它的說明，和其他錯誤一樣顯示錯誤提示卡（或表單內的錯誤卡），內容保留可以再送一次 */
  onSubmit: (values: TOutput) => Promise<void>
  submitLabel: string
  /** 獨立一頁的表單才給：最上面顯示標題列，「取消」改放在標題列左邊；onSubmit 成功後要離開這一頁 */
  title?: string
  /** header：送出放在標題列左上（例如編輯頁的「完成」），下面不再有按鈕；要一起給 title */
  submitPlacement?: 'bottom' | 'header'
  /**
   * 送出錯誤顯示在表單內、送出按鈕正上方，不用畫面下方的提示卡。
   * 放在底部視窗裡的表單要開：視窗的遮罩會蓋住提示卡，也點不到、唸不到
   */
  showErrorInForm?: boolean
  /** 有給時顯示「取消」：在送出按鈕左邊並排，有 title 時在標題列左邊；送出中停用 */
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
  title,
  submitPlacement = 'bottom',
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
    leavesOnSuccess: title !== undefined,
  })
  const { isSubmitting, isDirty } = form.formState
  useUnsavedChanges(isDirty)
  const isSubmitInHeader = submitPlacement === 'header'
  const buttons = { submitRef, submitLabel, isSubmitting, onCancel }

  return (
    <FormProvider {...form}>
      <form ref={formRef} noValidate className={className} onSubmit={(event) => void handleSubmit(event)}>
        {title && <FormHeader title={title} isSubmitInHeader={isSubmitInHeader} {...buttons} />}
        <fieldset disabled={isSubmitting} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
          {children}
        </fieldset>
        {submitError && <SubmitErrorCard error={submitError} />}
        {!isSubmitInHeader && <FormActions hasHeader={Boolean(title)} {...buttons} />}
      </form>
    </FormProvider>
  )
}

type FormButtonsProps = {
  submitRef: RefObject<HTMLButtonElement | null>
  submitLabel: string
  isSubmitting: boolean
  onCancel?: () => void
}

/** 獨立一頁的標題列：左邊放送出，或「取消」 */
function FormHeader({
  title,
  isSubmitInHeader,
  submitRef,
  submitLabel,
  isSubmitting,
  onCancel,
}: FormButtonsProps & { title: string; isSubmitInHeader: boolean }) {
  return (
    <SubpageHeader title={title}>
      {isSubmitInHeader ? (
        <TextButton ref={submitRef} type="submit" busy={isSubmitting}>
          <ChevronLeftIcon className="size-[18px]" />
          {submitLabel}
        </TextButton>
      ) : (
        onCancel && (
          <TextButton disabled={isSubmitting} onClick={onCancel}>
            取消
          </TextButton>
        )
      )}
    </SubpageHeader>
  )
}

/** 最下面的按鈕：有標題列時「取消」在標題列，這裡只有送出 */
function FormActions({
  hasHeader,
  submitRef,
  submitLabel,
  isSubmitting,
  onCancel,
}: FormButtonsProps & { hasHeader: boolean }) {
  const showsCancel = onCancel !== undefined && !hasHeader
  return (
    <div className={`grid gap-2 ${hasHeader ? 'mt-2' : 'mt-3'} ${showsCancel ? 'grid-cols-2' : ''}`}>
      {showsCancel && (
        <Button variant="secondary" disabled={isSubmitting} onClick={onCancel}>
          取消
        </Button>
      )}
      <Button ref={submitRef} type="submit" busy={isSubmitting}>
        {submitLabel}
      </Button>
    </div>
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

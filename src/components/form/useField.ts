import { useId } from 'react'
import { useFormContext, useFormState } from 'react-hook-form'

/** 欄位接上表單：control 給原生欄位（註冊、必填、錯誤關聯），shell 給 FieldShell（錯誤訊息） */
export function useField(name: string, required?: boolean) {
  const errorId = useId()
  const { register, getFieldState } = useFormContext()
  const formState = useFormState({ name })
  const error = getFieldState(name, formState).error?.message
  return {
    shell: { required, errorId, error },
    control: {
      ...register(name),
      'aria-required': required || undefined,
      'aria-invalid': error ? true : undefined,
      'aria-describedby': error ? errorId : undefined,
    },
  }
}

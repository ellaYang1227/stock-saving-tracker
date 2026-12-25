import { useId } from 'react'
import { useFormContext, useFormState } from 'react-hook-form'

/** 欄位接上表單：control 給原生欄位（註冊、必填、錯誤與說明的關聯），shell 給 FieldShell（錯誤訊息、說明） */
export function useField(name: string, { required, hint }: { required?: boolean; hint?: string } = {}) {
  const errorId = useId()
  const hintId = useId()
  const { register, getFieldState } = useFormContext()
  const formState = useFormState({ name })
  const error = getFieldState(name, formState).error?.message
  return {
    shell: { required, errorId, error, hintId, hint },
    control: {
      ...register(name),
      'aria-required': required || undefined,
      'aria-invalid': error ? true : undefined,
      'aria-describedby': [error && errorId, hint && hintId].filter(Boolean).join(' ') || undefined,
    },
  }
}

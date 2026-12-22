import { useFormContext, useFormState } from 'react-hook-form'

/** 欄位的註冊與錯誤訊息 */
export function useFieldError(name: string) {
  const { register, getFieldState } = useFormContext()
  const formState = useFormState({ name })
  return { register, message: getFieldState(name, formState).error?.message }
}

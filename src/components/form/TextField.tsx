import { useId, type InputHTMLAttributes } from 'react'
import { useFieldError } from '@/components/form/fieldError'
import { FieldShell } from '@/components/form/FieldShell'
import { fieldControlClass, type FieldSize } from '@/components/form/fieldStyles'

type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'name' | 'size'> & {
  name: string
  label: string
  required?: boolean
  size?: FieldSize
}

/** 文字、數字、日期欄位 */
export function TextField({ name, label, required, size = 'md', className = '', ...rest }: TextFieldProps) {
  const errorId = useId()
  const { register, message } = useFieldError(name)
  return (
    <FieldShell label={label} required={required} size={size} errorId={errorId} error={message}>
      <input
        {...rest}
        {...register(name)}
        aria-required={required || undefined}
        aria-invalid={message ? true : undefined}
        aria-describedby={message ? errorId : undefined}
        className={`${fieldControlClass(size)} ${className}`}
      />
    </FieldShell>
  )
}

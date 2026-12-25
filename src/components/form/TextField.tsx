import type { InputHTMLAttributes } from 'react'
import { FieldShell } from '@/components/form/FieldShell'
import { fieldControlClass, type FieldSize } from '@/components/form/fieldStyles'
import { useField } from '@/components/form/useField'

type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'name' | 'size'> & {
  name: string
  label: string
  required?: boolean
  size?: FieldSize
}

/** 文字、數字、日期欄位 */
export function TextField({ name, label, required, size = 'md', className = '', ...rest }: TextFieldProps) {
  const { shell, control } = useField(name, required)
  return (
    <FieldShell label={label} size={size} {...shell}>
      <input
        {...rest}
        {...control}
        className={`${fieldControlClass(size)} ${className}`}
      />
    </FieldShell>
  )
}

import type { InputHTMLAttributes } from 'react'
import { FieldShell } from '@/components/form/FieldShell'
import { fieldControlClass, type FieldSize } from '@/components/form/fieldStyles'
import { useField } from '@/components/form/useField'

type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'name' | 'size'> & {
  name: string
  label: string
  required?: boolean
  size?: FieldSize
  /** 欄位下方的說明（例如單位），報讀軟體會和欄位一起唸；有錯誤時只顯示錯誤 */
  hint?: string
}

/** 文字、數字、日期欄位 */
export function TextField({ name, label, required, size = 'md', hint, className = '', ...rest }: TextFieldProps) {
  const { shell, control } = useField(name, { required, hint })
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

import type { SelectHTMLAttributes } from 'react'
import { FieldShell } from '@/components/form/FieldShell'
import { fieldControlClass, type FieldSize } from '@/components/form/fieldStyles'
import { useField } from '@/components/form/useField'
import { ChevronDownIcon } from '@/components/ui/Icons'

type SelectFieldProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'name' | 'size'> & {
  name: string
  label: string
  options: { value: string; label: string }[]
  required?: boolean
  size?: FieldSize
}

/** 下拉選單：右側箭頭到邊框 12px，和左內距相同 */
export function SelectField({ name, label, options, required, size = 'md', ...rest }: SelectFieldProps) {
  const { shell, control } = useField(name, { required })
  return (
    <FieldShell label={label} size={size} {...shell}>
      <select
        {...rest}
        {...control}
        className={`${fieldControlClass(size)} appearance-none pr-10`}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDownIcon className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-mute" />
    </FieldShell>
  )
}

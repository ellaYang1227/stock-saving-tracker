import { useController, useFormContext } from 'react-hook-form'
import { SegmentedControl, type SegmentedOption } from '@/components/ui/SegmentedControl'

type SegmentedFieldProps = {
  name: string
  label: string
  options: readonly SegmentedOption<string>[]
  /** 換成另一個選項後要連動其他欄位時用，按已選的不會呼叫；這時表單的值已經更新 */
  onChange?: () => void
}

/** 表單裡的分段切換；選項固定、一定有選一個，所以沒有錯誤狀態 */
export function SegmentedField({ name, label, options, onChange }: SegmentedFieldProps) {
  const { control } = useFormContext()
  const { field } = useController({ name, control })
  const handleChange = (value: string) => {
    const isChanged = value !== field.value
    field.onChange(value)
    if (isChanged) onChange?.()
  }
  return <SegmentedControl label={label} options={options} value={String(field.value)} onChange={handleChange} />
}

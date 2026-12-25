import { useController, useFormContext } from 'react-hook-form'
import { SegmentedControl, type SegmentedOption } from '@/components/ui/SegmentedControl'

type SegmentedFieldProps = {
  name: string
  label: string
  options: readonly SegmentedOption<string>[]
}

/** 表單裡的分段切換；選項固定、一定有選一個，所以沒有錯誤狀態 */
export function SegmentedField({ name, label, options }: SegmentedFieldProps) {
  const { control } = useFormContext()
  const { field } = useController({ name, control })
  return <SegmentedControl label={label} options={options} value={String(field.value)} onChange={field.onChange} />
}

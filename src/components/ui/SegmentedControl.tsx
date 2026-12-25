import { useId } from 'react'

export type SegmentedOption<T extends string> = { value: T; label: string }

type SegmentedControlProps<T extends string> = {
  label: string
  options: readonly SegmentedOption<T>[]
  value: T
  onChange: (value: T) => void
}

/** 分段切換：幾個選項選一個，標籤在上方；放在表單裡、要存成欄位時用 SegmentedField */
export function SegmentedControl<T extends string>({ label, options, value, onChange }: SegmentedControlProps<T>) {
  const labelId = useId()
  return (
    <div role="group" aria-labelledby={labelId} className="mb-3">
      <span id={labelId} className="mb-1 block text-[13px] text-mute">
        {label}
      </span>
      <div className="flex rounded-xl bg-surface-track p-1">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.value === value}
            // 38px 高，可點範圍用透明的延伸補到 46px
            className="relative h-[38px] flex-1 rounded-lg px-2 text-sm after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] aria-pressed:bg-surface-selected aria-pressed:font-bold aria-pressed:shadow-selected"
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}

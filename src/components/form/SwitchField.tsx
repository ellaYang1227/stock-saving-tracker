import { useId } from 'react'
import { useController, useFormContext } from 'react-hook-form'
import { FieldHint } from '@/components/form/FieldHint'

type SwitchFieldProps = {
  name: string
  label: string
  /** 開著時不能關掉（例如目前的預設帳戶）；外觀不變，按了沒有作用 */
  lockedOn?: boolean
  /** 開關下方固定的說明（例如不能關的原因），報讀軟體會和開關一起唸 */
  hint?: string
}

/** 表單裡的開關：標籤在左、開關在右，下方有分隔線 */
export function SwitchField({ name, label, lockedOn = false, hint }: SwitchFieldProps) {
  const labelId = useId()
  const hintId = useId()
  const { control } = useFormContext()
  const { field } = useController({ name, control })
  const isOn = field.value === true
  const isLocked = isOn && lockedOn
  return (
    <div className="flex flex-wrap items-center gap-x-3 border-b border-line px-0.5 py-3">
      <span id={labelId} className="min-w-0 flex-1">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={isOn}
        aria-disabled={isLocked || undefined}
        aria-labelledby={labelId}
        aria-describedby={hint ? hintId : undefined}
        // 28px 高，可點範圍用透明的延伸補到 44px；after 是圓點
        className="relative h-7 w-[46px] shrink-0 rounded-full bg-line before:absolute before:inset-x-0 before:-inset-y-2 before:content-[''] after:absolute after:top-[3px] after:left-[3px] after:size-[22px] after:rounded-full after:bg-white after:shadow-[0_1px_2px_rgb(0_0_0/35%)] after:transition-[left] after:duration-150 after:content-[''] aria-checked:bg-transparent aria-checked:bg-(image:--switch-on) aria-checked:after:left-[21px]"
        onClick={() => {
          if (!isLocked) field.onChange(!isOn)
        }}
      />
      {hint && <FieldHint id={hintId}>{hint}</FieldHint>}
    </div>
  )
}

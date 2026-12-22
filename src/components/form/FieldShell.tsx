import type { ReactNode } from 'react'
import type { FieldSize } from '@/components/form/fieldStyles'
import { FieldErrorIcon } from '@/components/ui/Icons'

type FieldShellProps = {
  label: string
  required?: boolean
  size: FieldSize
  errorId: string
  error?: string
  children: ReactNode
}

/** 標籤包住欄位（點標籤會聚焦），錯誤顯示在欄位下方 */
export function FieldShell({ label, required, size, errorId, error, children }: FieldShellProps) {
  return (
    <div className="mb-3">
      <label className="block">
        <span className="mb-1 block text-[13px] text-mute">
          {label}
          {required && (
            <span aria-hidden="true" className="font-bold text-up">
              {' *'}
            </span>
          )}
        </span>
        {/* sm 欄位上下多留 4px，可點範圍補到 44px */}
        <span className={`relative block ${size === 'sm' ? 'py-1' : ''}`}>{children}</span>
      </label>
      {error && (
        <p id={errorId} className="mt-1 flex items-start gap-1 text-xs leading-[1.4] text-up">
          <FieldErrorIcon className="mt-px size-3.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  )
}

import type { ReactNode } from 'react'
import { FieldHint } from '@/components/form/FieldHint'
import type { FieldSize } from '@/components/form/fieldStyles'

type FieldShellProps = {
  label: string
  required?: boolean
  size: FieldSize
  errorId: string
  error?: string
  hintId: string
  /** 欄位下方的說明（例如單位）；有錯誤時只顯示錯誤 */
  hint?: string
  children: ReactNode
}

/** 標籤包住欄位（點標籤會聚焦），欄位下方顯示說明，有錯誤時改顯示錯誤，兩個不同時出現 */
export function FieldShell({ label, required, size, errorId, error, hintId, hint, children }: FieldShellProps) {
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
      {error ? (
        <p id={errorId} className="mt-1 text-xs leading-[1.4] text-up">
          {error}
        </p>
      ) : (
        hint && <FieldHint id={hintId}>{hint}</FieldHint>
      )}
    </div>
  )
}

import type { ButtonHTMLAttributes, Ref } from 'react'
import { Spinner } from '@/components/ui/Spinner'

export type ButtonVariant = 'primary' | 'secondary' | 'neutral' | 'danger' | 'acc' | 'err'
export type ButtonSize = 'md' | 'sm'

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  // 深藍實心，深色模式加一條畫在裡面的細框
  primary: 'bg-primary text-white shadow-[inset_0_0_0_1px_var(--primary-ring)]',
  // 淡藍底加框
  secondary: 'border-[1.5px] border-primary-line bg-primary-tint text-accent',
  // 確認視窗的取消類按鈕（灰玻璃）
  neutral: 'border-[1.5px] border-neutral-line bg-neutral-tint text-neutral-text',
  danger: 'bg-danger-solid text-white',
  // 用在提示卡裡：藍綠、紅色實心，深色模式加一條畫在裡面的細框
  acc: 'bg-acc-solid text-white shadow-[inset_0_0_0_1px_var(--acc-ring)]',
  err: 'bg-danger-solid text-white shadow-[inset_0_0_0_1px_var(--danger-ring)]',
}

const SIZE_CLASS: Record<ButtonSize, string> = {
  md: 'h-[46px] text-base',
  // 36px 高，可點範圍用透明的延伸補到 44px
  sm: 'relative h-9 text-sm after:absolute after:inset-x-0 after:-inset-y-1 after:content-[""]',
}

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  size?: ButtonSize
  /** 送出中：顯示轉圈與 busyLabel，用 aria-disabled 擋操作，焦點不會被移走 */
  busy?: boolean
  busyLabel?: string
  ref?: Ref<HTMLButtonElement>
}

/** 一般按鈕：預設 46px、sm 36px，圓角 12px、左右內距 12px */
export function Button({
  variant = 'primary',
  size = 'md',
  busy = false,
  busyLabel = '儲存中…',
  type = 'button',
  className = '',
  children,
  onClick,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 font-bold whitespace-nowrap disabled:opacity-70 aria-disabled:cursor-progress aria-disabled:opacity-75 ${VARIANT_CLASS[variant]} ${SIZE_CLASS[size]} ${className}`}
      aria-disabled={busy || undefined}
      aria-busy={busy || undefined}
      onClick={(event) => {
        if (busy) {
          event.preventDefault()
          return
        }
        onClick?.(event)
      }}
      {...rest}
    >
      {busy && <Spinner />}
      <span className="text-trim">{busy ? busyLabel : children}</span>
    </button>
  )
}

/** 純文字按鈕：沒有底色與外框，可點範圍至少 44px */
export function TextButton({ className = '', type = 'button', ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-11 min-w-11 items-center justify-center px-1 text-base text-accent disabled:opacity-70 ${className}`}
      {...rest}
    />
  )
}

import { useId, type ReactNode, type Ref } from 'react'
import { AlertCircleIcon, CheckCircleIcon, InfoCircleIcon } from '@/components/ui/Icons'
import type { ToastKind } from '@/components/toast/toastContext'

type NoticeCardProps = {
  ref?: Ref<HTMLDivElement>
  kind: ToastKind
  title: string
  description?: string
  /** 上下內距縮成 4px：帶按鈕、只有標題的提示卡 */
  compact?: boolean
  /** 浮在畫面上的提示卡才有陰影 */
  floating?: boolean
  /** 可以用程式把焦點移過來，報讀軟體會唸出標題與說明；不在 Tab 順序裡 */
  focusable?: boolean
  /** 文字右邊的按鈕 */
  children?: ReactNode
}

const ICONS = { ok: CheckCircleIcon, info: InfoCircleIcon, err: AlertCircleIcon }

/** 圖示＋粗體標題＋說明的外框卡：提示卡與表單內的錯誤卡共用同一套樣式 */
export function NoticeCard({
  ref,
  kind,
  title,
  description,
  compact = false,
  floating = false,
  focusable = false,
  children,
}: NoticeCardProps) {
  const titleId = useId()
  const descriptionId = useId()
  const Icon = ICONS[kind]
  const color = kind === 'err' ? 'border-up text-up' : 'border-acc text-acc'
  const shadow = floating ? 'shadow-[0_8px_24px_rgb(0_0_0/20%)]' : ''
  return (
    <div
      ref={ref}
      role={focusable ? 'group' : undefined}
      tabIndex={focusable ? -1 : undefined}
      aria-labelledby={focusable ? titleId : undefined}
      aria-describedby={focusable && description ? descriptionId : undefined}
      className={`flex items-center gap-2 rounded-xl border bg-bg bg-linear-to-b from-surface-card to-surface-card pl-3 text-[13px] leading-normal ${shadow} ${focusable ? 'outline-none' : ''} ${color} ${compact ? 'py-1' : 'py-3'} pr-3`}
    >
      <Icon className="size-[18px] shrink-0" />
      <div className="min-w-0 flex-1">
        <b id={titleId} className="block text-sm leading-normal">{title}</b>
        {description && <span id={descriptionId} className="block text-ink">{description}</span>}
      </div>
      {children}
    </div>
  )
}

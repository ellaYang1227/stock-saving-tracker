import { useContext, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/Button'
import { CloseIcon } from '@/components/ui/Icons'
import { NoticeCard } from '@/components/toast/NoticeCard'
import { ToastAnnouncementContext, ToastListContext, type Toast } from '@/components/toast/toastContext'
import { useToast } from '@/components/toast/useToast'

const AUTO_DISMISS_MS = 3000

/**
 * 分頁列上方 16px 的提示卡，同時多張時往上疊、新的在上面、間距 8px。
 * 報讀用的 live region 一直留在畫面上、只換內容，報讀軟體才會唸出新出現的提示卡
 */
export function ToastViewport() {
  const toasts = useContext(ToastListContext)
  const { status, alert } = useContext(ToastAnnouncementContext)
  return (
    <>
      <div role="status" className="sr-only">
        {status && <span key={status.key}>{status.text}</span>}
      </div>
      <div role="alert" className="sr-only">
        {alert && <span key={alert.key}>{alert.text}</span>}
      </div>
      {toasts.length > 0 && (
        <div className="flex flex-col gap-2 px-[max(0.75rem,env(safe-area-inset-left),env(safe-area-inset-right))] pb-4">
          {toasts.map((toast) => (
            <ToastCard key={toast.id} toast={toast} />
          ))}
        </div>
      )}
    </>
  )
}

function ToastCard({ toast }: { toast: Toast }) {
  const { dismiss } = useToast()
  const { id, kind, title, description, action, sticky, onDismiss, focusAction } = toast
  const actionRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (focusAction) actionRef.current?.focus()
  }, [focusAction])
  const isError = kind === 'err'

  useEffect(() => {
    if (sticky) return
    const timer = window.setTimeout(() => dismiss(id), AUTO_DISMISS_MS)
    return () => window.clearTimeout(timer)
  }, [id, sticky, dismiss, toast])

  // 帶按鈕只有標題時上下 4px，其餘 12px；× 的負邊距等於上下內距，可點範圍 44px 不撐高卡片
  const isCompact = action !== undefined && description === undefined

  return (
    <NoticeCard kind={kind} title={title} description={description} compact={isCompact} floating>
      {action && (
        <Button
          ref={actionRef}
          size="sm"
          variant={isError ? 'err' : 'acc'}
          className="z-10 shrink-0"
          onClick={() => {
            dismiss(id)
            action.onClick()
          }}
        >
          {action.label}
        </Button>
      )}
      {sticky && (
        <button
          type="button"
          aria-label="關閉提示"
          className={`relative z-0 -mr-[15px] flex size-11 shrink-0 items-center justify-center text-mute ${isCompact ? '-my-1' : '-my-3'} ${action ? '-ml-[11px]' : ''}`}
          onClick={() => {
            dismiss(id)
            onDismiss?.()
          }}
        >
          <CloseIcon className="size-3.5" />
        </button>
      )}
    </NoticeCard>
  )
}

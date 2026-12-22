import { useEffect, useRef, type ReactNode } from 'react'

type BottomSheetProps = {
  role?: 'dialog' | 'alertdialog'
  labelledBy: string
  describedBy?: string
  /** 按 Esc 或點背景時呼叫；處理中（例如刪除中）傳 undefined 就不能關 */
  onClose?: () => void
  children: ReactNode
}

/**
 * 底部視窗：用原生 dialog 的 showModal，焦點不會跑到後面的畫面，Esc 可以關閉；
 * 掛上時打開，卸下時把焦點還給打開前的元素。要顯示時才渲染
 */
export function BottomSheet({ role = 'dialog', labelledBy, describedBy, onClose, children }: BottomSheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    dialog.showModal()
    return () => {
      if (dialog.open) dialog.close()
      opener?.focus()
    }
  }, [])

  return (
    <dialog
      ref={dialogRef}
      role={role === 'alertdialog' ? 'alertdialog' : undefined}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      className="inset-x-0 top-auto bottom-0 m-0 mx-auto max-h-[85dvh] w-full max-w-xl overflow-y-auto rounded-t-[20px] border-0 border-t border-surface-line bg-surface p-0 text-ink backdrop:bg-scrim"
      onCancel={(event) => {
        // Esc：交給呼叫端決定要不要關
        event.preventDefault()
        onCloseRef.current?.()
      }}
      onClick={(event) => {
        // 點到 dialog 本身代表點在背景上（內容都包在裡面的 div）
        if (event.target === event.currentTarget) onCloseRef.current?.()
      }}
    >
      <div className="px-5 pt-5 pb-[calc(28px+env(safe-area-inset-bottom))]">{children}</div>
    </dialog>
  )
}

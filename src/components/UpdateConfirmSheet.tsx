import { useRef } from 'react'
import { ConfirmSheet } from '@/components/sheet/ConfirmSheet'

type UpdateConfirmSheetProps = {
  onUpdate: () => void
  /** didUpdate：選了「更新」（頁面會重新整理）；false 是「先不要」、Esc 或點遮罩 */
  onClose: (didUpdate: boolean) => void
}

/** 有還沒儲存的內容時，按「更新」前的確認視窗 */
export function UpdateConfirmSheet({ onUpdate, onClose }: UpdateConfirmSheetProps) {
  const didUpdateRef = useRef(false)

  return (
    <ConfirmSheet
      title="要更新嗎？"
      description="有還沒儲存的內容，更新後會清除。"
      confirmLabel="更新"
      cancelLabel="先不要"
      busyLabel="更新中…"
      errorTitle="無法更新"
      onConfirm={async () => {
        didUpdateRef.current = true
        onUpdate()
        await Promise.resolve()
      }}
      onClose={() => onClose(didUpdateRef.current)}
    />
  )
}

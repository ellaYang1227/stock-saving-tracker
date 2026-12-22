import { useId, useState } from 'react'
import { BottomSheet } from '@/components/sheet/BottomSheet'
import { useToast } from '@/components/toast/useToast'
import { Button } from '@/components/ui/Button'
import { logError } from '@/lib/logError'

type ConfirmSheetProps = {
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  busyLabel?: string
  /** 失敗時的錯誤提示卡 */
  errorTitle: string
  errorDescription?: string
  /** 丟出錯誤代表失敗：視窗關閉、顯示錯誤提示卡 */
  onConfirm: () => Promise<void>
  onClose: () => void
}

/** 刪除等無法復原的動作前的確認視窗：左取消（灰玻璃）、右紅色確認，焦點預設在取消 */
export function ConfirmSheet({
  title,
  description,
  confirmLabel = '刪除',
  cancelLabel = '取消',
  busyLabel = '刪除中…',
  errorTitle,
  errorDescription,
  onConfirm,
  onClose,
}: ConfirmSheetProps) {
  const titleId = useId()
  const descriptionId = useId()
  const { show } = useToast()
  const [isBusy, setIsBusy] = useState(false)

  const handleConfirm = async () => {
    setIsBusy(true)
    try {
      await onConfirm()
      onClose()
    } catch (error) {
      logError('確認動作失敗', error)
      onClose()
      show({ kind: 'err', title: errorTitle, description: errorDescription })
    }
  }

  return (
    <BottomSheet
      role="alertdialog"
      labelledBy={titleId}
      describedBy={descriptionId}
      onClose={isBusy ? undefined : onClose}
    >
      <h2 id={titleId} className="mb-2 text-base font-bold">
        {title}
      </h2>
      <p id={descriptionId} className="mb-3 text-[13px] text-mute">
        {description}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="neutral" disabled={isBusy} onClick={onClose}>
          {cancelLabel}
        </Button>
        <Button variant="danger" busy={isBusy} busyLabel={busyLabel} onClick={() => void handleConfirm()}>
          {confirmLabel}
        </Button>
      </div>
    </BottomSheet>
  )
}

import { useEffect, useRef, useState } from 'react'
import { ConfirmSheet } from '@/components/sheet/ConfirmSheet'
import { useToast } from '@/components/toast/useToast'
import { useAppUpdate } from '@/lib/useAppUpdate'
import { hasUnsavedChanges } from '@/lib/unsavedChanges'

const TOAST_ID = 'app-update'

/** 有新版時顯示提示卡；按 × 收起後，重新整理或偵測到下一版才再出現 */
export function UpdatePrompt() {
  const { hasUpdate, updateVersion, applyUpdate } = useAppUpdate()
  const { show, dismiss } = useToast()
  // 收起狀態只存在記憶體，重新整理就清掉；從背景切回不會重新掛載，維持收起
  const [dismissedVersion, setDismissedVersion] = useState<number | null>(null)
  // 有還沒儲存的內容時，按「更新」先問；選「先不要」要把提示卡放回來
  const [isConfirming, setIsConfirming] = useState(false)
  const [reshowCount, setReshowCount] = useState(0)
  const isUpdatingRef = useRef(false)
  const isVisible = hasUpdate && dismissedVersion !== updateVersion
  // applyUpdate 每次 render 都是新的函式，用 ref 才不會每次 render 都重新顯示
  const applyUpdateRef = useRef(applyUpdate)
  useEffect(() => {
    applyUpdateRef.current = applyUpdate
  })

  useEffect(() => {
    if (!isVisible) {
      dismiss(TOAST_ID)
      return
    }
    show({
      id: TOAST_ID,
      kind: 'info',
      title: '有新版本',
      action: {
        label: '更新',
        onClick: () => {
          if (hasUnsavedChanges()) setIsConfirming(true)
          else applyUpdateRef.current()
        },
      },
      closeOnRouteChange: false,
      onDismiss: () => setDismissedVersion(updateVersion),
    })
  }, [isVisible, updateVersion, reshowCount, show, dismiss])

  if (!isConfirming) return null
  return (
    <ConfirmSheet
      title="要更新嗎？"
      description="有還沒儲存的內容，更新後會清除。"
      confirmLabel="更新"
      cancelLabel="先不要"
      busyLabel="更新中…"
      errorTitle="無法更新"
      onConfirm={async () => {
        isUpdatingRef.current = true
        applyUpdateRef.current()
        await Promise.resolve()
      }}
      onClose={() => {
        setIsConfirming(false)
        // 選「更新」時頁面會重新整理，不用放回提示卡
        if (!isUpdatingRef.current) setReshowCount((count) => count + 1)
      }}
    />
  )
}

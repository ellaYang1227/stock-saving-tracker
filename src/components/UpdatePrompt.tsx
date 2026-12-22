import { useEffect, useRef, useState } from 'react'
import { useToast } from '@/components/toast/useToast'
import { UpdateConfirmSheet } from '@/components/UpdateConfirmSheet'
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
  // version：放回提示卡時是哪一版，只有這一版的提示卡要搶焦點，之後的新版不會
  const [reshow, setReshow] = useState({ count: 0, version: -1 })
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
      focusAction: reshow.version === updateVersion,
    })
  }, [isVisible, updateVersion, reshow, show, dismiss])

  if (!isConfirming) return null
  return (
    <UpdateConfirmSheet
      onUpdate={() => applyUpdateRef.current()}
      onClose={(didUpdate) => {
        setIsConfirming(false)
        // 選「更新」時頁面會重新整理，不用放回提示卡
        if (!didUpdate) setReshow(({ count }) => ({ count: count + 1, version: updateVersion }))
      }}
    />
  )
}

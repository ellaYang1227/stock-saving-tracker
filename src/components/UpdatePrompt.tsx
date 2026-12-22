import { useEffect, useRef, useState } from 'react'
import { useToast } from '@/components/toast/useToast'
import { useAppUpdate } from '@/lib/useAppUpdate'

const TOAST_ID = 'app-update'

/** 有新版時顯示提示卡；按 × 收起後，重新整理或偵測到下一版才再出現 */
export function UpdatePrompt() {
  const { hasUpdate, updateVersion, applyUpdate } = useAppUpdate()
  const { show, dismiss } = useToast()
  // 收起狀態只存在記憶體，重新整理就清掉；從背景切回不會重新掛載，維持收起
  const [dismissedVersion, setDismissedVersion] = useState<number | null>(null)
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
      action: { label: '更新', onClick: () => applyUpdateRef.current() },
      closeOnRouteChange: false,
      onDismiss: () => setDismissedVersion(updateVersion),
    })
  }, [isVisible, updateVersion, show, dismiss])

  return null
}

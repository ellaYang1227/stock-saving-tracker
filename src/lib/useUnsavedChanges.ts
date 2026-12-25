import { useEffect, useId } from 'react'
import { setUnsavedChanges } from '@/lib/unsavedChanges'

/** 讓「有新版本」知道這個視窗有還沒儲存的內容，別的視窗更新時才不會被重新整理 */
export function useUnsavedChanges(hasChanges: boolean) {
  const key = useId()
  useEffect(() => {
    setUnsavedChanges(key, hasChanges)
    return () => setUnsavedChanges(key, false)
  }, [key, hasChanges])
}

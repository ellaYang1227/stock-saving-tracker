import { useEffect, useRef, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { hasUnsavedChanges } from '@/lib/unsavedChanges'

/** 回到前景時檢查新版，並提供更新到新版的方法 */
export function useAppUpdate() {
  const registrationRef = useRef<ServiceWorkerRegistration | undefined>(undefined)
  // 每偵測到一版新的就加一，讓收起的「有新版本」在下一版出現時再顯示
  const [updateVersion, setUpdateVersion] = useState(0)
  const {
    needRefresh: [hasUpdate, setHasUpdate],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW: (_url, registration) => {
      registrationRef.current = registration
      // 套件只通知第一次發現的新版，那次下載失敗、之後重試成功時不會再通知
      registration?.addEventListener('updatefound', () => {
        const worker = registration.installing
        worker?.addEventListener('statechange', () => {
          // 沒有 controller 代表第一次安裝，不是更新
          if (worker.state !== 'installed' || !navigator.serviceWorker.controller) return
          setHasUpdate(true)
          setUpdateVersion((version) => version + 1)
        })
      })
    },
    // 別的視窗按了「更新」、新版開始控制這個視窗時：有還沒儲存的內容就不重新整理，
    // 留著「有新版本」等使用者存好再按（舊版程式已經全部載入，換頁不需要再下載檔案）
    onNeedReload: () => {
      if (!hasUnsavedChanges()) window.location.reload()
    },
    onRegisterError: (error) => console.error('service worker 註冊失敗', error),
  })

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible' || !navigator.onLine) return
      // 網路不穩時會失敗，不影響使用，下次回到前景再檢查
      registrationRef.current?.update().catch(() => undefined)
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [])

  const applyUpdate = () => {
    // 其他視窗已經換上新版，這裡只需要重新整理
    if (!registrationRef.current?.waiting) {
      window.location.reload()
      return
    }
    // 第一次開啟 App 的頁面，套件不會在更新後重新整理，所以自己監聽
    navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), {
      once: true,
    })
    void updateServiceWorker()
  }

  return { hasUpdate, updateVersion, applyUpdate }
}

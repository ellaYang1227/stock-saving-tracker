import { useEffect, useRef } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'

/** 回到前景時檢查新版，並提供更新到新版的方法 */
export function useAppUpdate() {
  const registrationRef = useRef<ServiceWorkerRegistration | undefined>(undefined)
  const {
    needRefresh: [hasUpdate],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW: (_url, registration) => {
      registrationRef.current = registration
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
    // 第一次開啟 App 的頁面，套件不會在更新後重新整理，所以自己監聽
    navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), {
      once: true,
    })
    void updateServiceWorker()
  }

  return { hasUpdate, applyUpdate }
}

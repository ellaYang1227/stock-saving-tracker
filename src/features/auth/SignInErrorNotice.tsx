import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { supabase } from '@/lib/supabase'

/** 從 Google 返回卻沒有登入成功（例如按了取消）時提醒 */
export function SignInErrorNotice() {
  const [hasError, setHasError] = useState(false)

  useEffect(() => {
    let isActive = true
    void supabase?.auth.initialize().then(({ error }) => {
      if (!error || !isActive) return
      setHasError(true)
      // 拿掉網址上的錯誤參數，重新整理才不會再出現
      window.history.replaceState(window.history.state, '', window.location.pathname)
    })
    return () => {
      isActive = false
    }
  }, [])

  return (
    <div role="status">
      {hasError && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-line px-4 py-2 text-sm">
          登入沒有完成
          <Link
            to="/settings"
            className="inline-flex min-h-11 items-center font-bold text-accent"
            onClick={() => setHasError(false)}
          >
            再試一次
          </Link>
        </div>
      )}
    </div>
  )
}

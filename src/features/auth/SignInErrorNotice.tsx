import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router'
import { useToast } from '@/components/toast/useToast'
import { supabase } from '@/lib/supabase'

/** 從 Google 返回卻沒有登入成功（例如按了取消）時，用提示卡提醒；換頁就關閉 */
export function SignInErrorNotice() {
  const { show } = useToast()
  const navigate = useNavigate()
  // 只在開啟 App 時檢查一次，navigate 換了也不重跑
  const navigateRef = useRef(navigate)
  useEffect(() => {
    navigateRef.current = navigate
  })

  useEffect(() => {
    let isActive = true
    void supabase?.auth.initialize().then(({ error }) => {
      if (!error || !isActive) return
      // 拿掉網址上的錯誤參數，重新整理才不會再出現
      window.history.replaceState(window.history.state, '', window.location.pathname)
      show({
        id: 'sign-in-error',
        kind: 'err',
        title: '登入沒有完成',
        action: { label: '再試一次', onClick: () => void navigateRef.current('/settings') },
      })
    })
    return () => {
      isActive = false
    }
  }, [show])

  return null
}

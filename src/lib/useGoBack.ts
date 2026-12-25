import { useCallback, useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router'

/** 回上一頁；直接用網址打開、沒有上一頁時改到 fallback。呼叫的頁面已經離開時不做事，避免儲存完成後把人帶離現在的頁面 */
export function useGoBack(fallback: string) {
  const navigate = useNavigate()
  const { key } = useLocation()
  const isMountedRef = useRef(false)
  // 要用 useLayoutEffect：子元件可能在 useEffect 就呼叫（例如編輯頁的 LeavePage），那時父元件的 useEffect 還沒執行
  useLayoutEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])
  return useCallback(() => {
    if (!isMountedRef.current) return
    // 這次打開 App 的第一個頁面，key 是 'default'
    if (key === 'default') void navigate(fallback, { replace: true })
    else void navigate(-1)
  }, [navigate, key, fallback])
}

import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router'

/** 回上一頁；直接用網址打開、沒有上一頁時改到 fallback */
export function useGoBack(fallback: string) {
  const navigate = useNavigate()
  const { key } = useLocation()
  return useCallback(() => {
    // 這次打開 App 的第一個頁面，key 是 'default'
    if (key === 'default') void navigate(fallback, { replace: true })
    else void navigate(-1)
  }, [navigate, key, fallback])
}

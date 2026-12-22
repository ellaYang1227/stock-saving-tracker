import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import {
  ToastActionsContext,
  ToastListContext,
  type Toast,
  type ToastOptions,
} from '@/components/toast/toastContext'

let nextId = 0

/** 提示卡的狀態；要放在路由裡面，才能在換頁時關閉該關的提示卡 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const dismiss = useCallback((id: string) => {
    setToasts((list) => list.filter((toast) => toast.id !== id))
  }, [])

  const show = useCallback((options: ToastOptions) => {
    const id = options.id ?? `toast-${++nextId}`
    const sticky = options.kind === 'err' || options.action !== undefined
    const toast: Toast = { ...options, id, sticky, closeOnRouteChange: options.closeOnRouteChange ?? sticky }
    // 新的放最前面，畫面上排在最上面
    setToasts((list) => [toast, ...list.filter((item) => item.id !== id)])
    return id
  }, [])

  const { key } = useLocation()
  const isFirstLocation = useRef(true)
  useEffect(() => {
    if (isFirstLocation.current) {
      isFirstLocation.current = false
      return
    }
    setToasts((list) => list.filter((toast) => !toast.closeOnRouteChange))
  }, [key])

  const actions = useMemo(() => ({ show, dismiss }), [show, dismiss])

  return (
    <ToastActionsContext value={actions}>
      <ToastListContext value={toasts}>{children}</ToastListContext>
    </ToastActionsContext>
  )
}

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import {
  ToastActionsContext,
  ToastAnnouncementContext,
  ToastListContext,
  type Toast,
  type ToastAnnouncements,
  type ToastOptions,
} from '@/components/toast/toastContext'

let nextId = 0
let nextAnnouncementKey = 0

const NO_ANNOUNCEMENTS: ToastAnnouncements = { status: null, alert: null }

/** 提示卡的狀態；要放在路由裡面，才能在換頁時關閉該關的提示卡 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  // 只在新增時更新；收掉一張時清空，不會換成下面那張而把舊的再唸一次
  const [announcements, setAnnouncements] = useState(NO_ANNOUNCEMENTS)

  const dismiss = useCallback((id: string) => {
    setToasts((list) => list.filter((toast) => toast.id !== id))
    setAnnouncements(({ status, alert }) => ({
      status: status?.toastId === id ? null : status,
      alert: alert?.toastId === id ? null : alert,
    }))
  }, [])

  const show = useCallback((options: ToastOptions) => {
    const id = options.id ?? `toast-${++nextId}`
    const sticky = options.kind === 'err' || options.action !== undefined
    const toast: Toast = { ...options, id, sticky, closeOnRouteChange: options.closeOnRouteChange ?? sticky }
    // 新的放最前面，畫面上排在最上面
    setToasts((list) => [toast, ...list.filter((item) => item.id !== id)])
    const announcement = {
      key: ++nextAnnouncementKey,
      toastId: id,
      text: [options.title, options.description].filter(Boolean).join('。'),
      closeOnRouteChange: toast.closeOnRouteChange,
    }
    setAnnouncements((current) => {
      const region = options.kind === 'err' ? 'alert' : 'status'
      // iPhone 旁白遇到和上一則一模一樣的文字不會再唸，加一個不換行空白讓文字不同（唸起來一樣）
      const text = current[region]?.text === announcement.text ? `${announcement.text}\u00A0` : announcement.text
      return { ...current, [region]: { ...announcement, text } }
    })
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
    // 只清掉跟著卡片一起關閉的；換頁不關的（成功、一般資訊、有新版本）留著，先顯示再回上一頁時才唸得完
    setAnnouncements(({ status, alert }) => ({
      status: status?.closeOnRouteChange ? null : status,
      alert: alert?.closeOnRouteChange ? null : alert,
    }))
  }, [key])

  const actions = useMemo(() => ({ show, dismiss }), [show, dismiss])

  return (
    <ToastActionsContext value={actions}>
      <ToastListContext value={toasts}>
        <ToastAnnouncementContext value={announcements}>{children}</ToastAnnouncementContext>
      </ToastListContext>
    </ToastActionsContext>
  )
}

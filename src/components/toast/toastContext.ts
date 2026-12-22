import { createContext } from 'react'

export type ToastKind = 'ok' | 'info' | 'err'

export type ToastOptions = {
  /** 同一個 id 再呼叫一次會換掉舊的那張，移到最上面 */
  id?: string
  kind: ToastKind
  title: string
  description?: string
  action?: { label: string; onClick: () => void }
  /** 任何路由變化時關閉；預設錯誤與帶按鈕的關閉 */
  closeOnRouteChange?: boolean
  /** 使用者按 × 收起時呼叫（換頁或自動消失不算） */
  onDismiss?: () => void
  /** 出現時把焦點移到按鈕（例如關掉確認視窗後把提示卡放回來，鍵盤使用者才不用從頭找） */
  focusAction?: boolean
}

export type Toast = ToastOptions & { id: string; sticky: boolean; closeOnRouteChange: boolean }

export type ToastActions = {
  show: (options: ToastOptions) => string
  dismiss: (id: string) => void
}

export const ToastActionsContext = createContext<ToastActions | null>(null)
export const ToastListContext = createContext<Toast[]>([])

/** 報讀用的最新一則提示；key 每次新增都換，同樣的文字再出現一次也會整個換掉節點、重新唸 */
export type ToastAnnouncement = { key: number; toastId: string; text: string; closeOnRouteChange: boolean }

export type ToastAnnouncements = { status: ToastAnnouncement | null; alert: ToastAnnouncement | null }

export const ToastAnnouncementContext = createContext<ToastAnnouncements>({ status: null, alert: null })

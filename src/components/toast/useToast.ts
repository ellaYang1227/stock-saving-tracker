import { useContext } from 'react'
import { ToastActionsContext } from '@/components/toast/toastContext'

/** 顯示提示卡：成功與一般資訊 3 秒後消失；錯誤與帶按鈕的停留到按 × */
export function useToast() {
  const actions = useContext(ToastActionsContext)
  if (!actions) throw new Error('useToast 要放在 ToastProvider 裡面')
  return actions
}

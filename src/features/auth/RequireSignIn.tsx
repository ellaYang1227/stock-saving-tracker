import type { User } from '@supabase/supabase-js'
import type { ReactNode } from 'react'
import { Navigate } from 'react-router'
import { useAuth } from '@/features/auth/useAuth'

/** 要登入才能看的頁面：還在讀取登入狀態時先不顯示，未登入時回設定頁 */
export function RequireSignIn({ children }: { children: (user: User) => ReactNode }) {
  const { isLoading, user } = useAuth()
  if (isLoading) return null
  if (!user) return <Navigate to="/settings" replace />
  return children(user)
}

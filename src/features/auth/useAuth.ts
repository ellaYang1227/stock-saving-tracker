import type { User } from '@supabase/supabase-js'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

/** 登入狀態與登入、登出 */
export function useAuth() {
  const queryClient = useQueryClient()
  // undefined 代表還在讀取
  const [user, setUser] = useState<User | null | undefined>(supabase ? undefined : null)

  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null))
    return () => data.subscription.unsubscribe()
  }, [])

  const signIn = async () => {
    if (!supabase) return
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        // 沒有對應頁面的網址會被導回總覽並遺失登入參數，所以固定回首頁
        redirectTo: `${window.location.origin}/`,
        queryParams: { prompt: 'select_account' },
      },
    })
    if (error) throw error
  }

  const signOut = async () => {
    if (!supabase) return
    // 只登出這台裝置
    const { error } = await supabase.auth.signOut({ scope: 'local' })
    if (error) throw error
    // 避免下一個登入的人看到前一個人的資料
    queryClient.clear()
  }

  return { isConfigured: supabase !== null, isLoading: user === undefined, user: user ?? null, signIn, signOut }
}

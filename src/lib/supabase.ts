import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/database.types'

const url = import.meta.env.VITE_SUPABASE_URL
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

/** 還沒設定環境變數時是 null，App 仍可開啟 */
export const supabase =
  url && publishableKey
    ? createClient<Database>(url, publishableKey, {
        // Passkey 是 Beta，綁定流程由 US-1.1、US-9.2 處理
        auth: { flowType: 'pkce', experimental: { passkey: true } },
      })
    : null

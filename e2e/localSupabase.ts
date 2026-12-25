import { execSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { test as base } from '@playwright/test'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { withDevServer } from './devServer.ts'

// 需要登入、資料庫的測試用這個 test：開發伺服器連本機 Supabase，用到 user 的測試是已登入，只用 page、devUrl 的是未登入

interface LocalSupabase {
  url: string
  publishableKey: string
  secretKey: string
}

interface TestUser {
  id: string
  email: string
  /** service_role 的 client：不受 RLS 限制，給測試準備與檢查資料 */
  admin: SupabaseClient
}

const STATUS_ENV = 'E2E_LOCAL_SUPABASE_STATUS'

const run = (command: string) => execSync(command, { encoding: 'utf8', stdio: 'pipe', timeout: 60_000 })

/** 執行 supabase status；CI 用 setup-cli 裝的 supabase，本機沒裝時用 npx */
function readStatus() {
  let cli = 'supabase'
  try {
    run('supabase --version')
  } catch {
    cli = 'npx --yes supabase'
  }
  try {
    return run(`${cli} status -o json`)
  } catch {
    return ''
  }
}

// supabase status 要約 3 秒，只讀一次：Playwright 先在主程序載入測試檔、再開 worker，worker 會繼承這裡設的環境變數。
// 金鑰只放在記憶體，不寫進檔案；沒有用到這個檔的測試不會執行。沒繼承到時（例如編輯器的外掛）由 worker 自己讀
if (process.env.TEST_WORKER_INDEX === undefined) process.env[STATUS_ENV] = readStatus()

/** 讀本機 Supabase 的網址與金鑰；不是本機就丟錯，避免把測試資料寫進正式專案 */
function getLocalSupabase(): LocalSupabase {
  const status = process.env[STATUS_ENV] ?? readStatus()
  if (!status) {
    throw new Error('讀不到本機 Supabase：請先開 Docker，執行 `npx supabase start`，啟動完成後再跑一次測試')
  }
  const { API_URL: url, PUBLISHABLE_KEY: publishableKey, SECRET_KEY: secretKey } = JSON.parse(status) as Record<string, string | undefined>
  if (!url || !publishableKey || !secretKey) {
    throw new Error('本機 Supabase 沒有完全啟動（少了網址或金鑰）：請執行 `npx supabase stop` 再 `npx supabase start`')
  }
  const { hostname } = new URL(url)
  if (hostname !== '127.0.0.1' && hostname !== 'localhost') {
    throw new Error(`測試只能連本機 Supabase，讀到的主機是 ${hostname}，已停止，沒有寫入任何資料`)
  }
  return { url, publishableKey, secretKey }
}

/** 用密碼登入，回傳 supabase-js 要存進 localStorage 的內容（名稱與格式由 supabase-js 決定） */
async function signIn({ url, publishableKey }: LocalSupabase, email: string, password: string) {
  const saved = new Map<string, string>()
  const client = createClient(url, publishableKey, {
    auth: {
      autoRefreshToken: false,
      storage: {
        getItem: (key) => saved.get(key) ?? null,
        setItem: (key, value) => void saved.set(key, value),
        removeItem: (key) => void saved.delete(key),
      },
    },
  })
  const { error } = await client.auth.signInWithPassword({ email, password })
  if (error) throw new Error('測試使用者登入失敗', { cause: error })
  return Array.from(saved, ([name, value]) => ({ name, value }))
}

/** 刪除測試使用者；他的帳戶、交易、股利都設了 on delete cascade，會一起刪除 */
async function deleteUser(admin: SupabaseClient, id: string) {
  const { error } = await admin.auth.admin.deleteUser(id)
  if (error) throw new Error(`測試使用者 ${id} 沒有刪除`, { cause: error })
}

export const test = base.extend<{ user: TestUser }, { localSupabase: LocalSupabase; devUrl: string }>({
  localSupabase: [
    // Playwright 規定第一個參數要用解構寫法
    // eslint-disable-next-line no-empty-pattern
    async ({}, use) => use(getLocalSupabase()),
    { scope: 'worker', timeout: 90_000 },
  ],

  devUrl: [
    async ({ localSupabase }, use) =>
      withDevServer(use, {
        'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(localSupabase.url),
        'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(localSupabase.publishableKey),
      }),
    { scope: 'worker', timeout: 60_000 },
  ],

  user: async ({ context, devUrl, localSupabase }, use) => {
    const admin = createClient(localSupabase.url, localSupabase.secretKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const email = `e2e-${randomUUID()}@example.com`
    const password = randomUUID()
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true })
    if (error) throw new Error('建立測試使用者失敗', { cause: error })
    const { id } = data.user
    try {
      // 只在測試開始前寫入一次，不用 addInitScript：那會在每次換頁重寫，測試就沒辦法登出
      const localStorage = await signIn(localSupabase, email, password)
      await context.setStorageState({ cookies: [], origins: [{ origin: new URL(devUrl).origin, localStorage }] })
      await use({ id, email, admin })
    } finally {
      await deleteUser(admin, id)
    }
  },
})

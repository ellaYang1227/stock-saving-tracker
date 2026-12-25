import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test as base } from '@playwright/test'
import { createServer } from 'vite'

/**
 * 開一個開發伺服器，把網址（結尾有 /）交給 use，用完關掉。
 * 用空的埠與獨立的快取資料夾，不和別的伺服器互相影響；envDir 關掉，不讀 .env.local 的正式 Supabase 設定。
 * define 給要換掉的環境變數，例如 localSupabase.ts 的本機 Supabase 網址
 */
export async function withDevServer(use: (url: string) => Promise<void>, define: Record<string, string> = {}) {
  const cacheDir = await mkdtemp(join(tmpdir(), 'stock-e2e-vite-'))
  const server = await createServer({ cacheDir, define, envDir: false, logLevel: 'error', server: { port: 0 } })
  try {
    await server.listen()
    const url = server.resolvedUrls?.local[0]
    if (!url) throw new Error('開發伺服器沒有啟動')
    await use(url)
  } finally {
    await server.close()
    await rm(cacheDir, { recursive: true, force: true })
  }
}

// 範例畫面（/dev/components）建置後的檔案沒有，而 CI「lint 與建置」不啟動 playwright.config.ts 的開發伺服器，所以這裡自己開一個
export const test = base.extend<object, { devUrl: string }>({
  devUrl: [
    // Playwright 規定第一個參數要用解構寫法
    // eslint-disable-next-line no-empty-pattern
    async ({}, use) => withDevServer(use),
    { scope: 'worker', timeout: 60_000 },
  ],
})

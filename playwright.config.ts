import { defineConfig, devices } from '@playwright/test'

// 畫面與操作測試：跑在建置後的檔案（vite build＋vite preview），和正式站一樣
// 三種寬度：390×844 是基準畫面，另外看 360 寬與桌機 1280 寬（CLAUDE.md〈切版〉）
// 不用 vite preview 的預設 4173，也不沿用已經在跑的伺服器：避免測到別的資料夾的建置（含正式 Supabase 設定）；埠被占用時直接失敗
const PORT = 4174
// 範例畫面（/dev/components）只在開發模式註冊、建置後的檔案沒有，用到它的驗收測試改連這個開發伺服器（test.use({ baseURL: DEV_URL })）
export const DEV_URL = 'http://localhost:4175'
// 只跑共用的畫面測試、不跑驗收測試與本機 Supabase 的自我檢查：CI「lint 與建置」用，那個工作沒有 Supabase
// （驗收測試由「驗收測試」工作只跑已完成的卡，有用到本機 Supabase 時連自我檢查一起跑）
const skipAcceptance = process.env.E2E_SKIP_ACCEPTANCE === '1'

export default defineConfig({
  testDir: 'e2e',
  testIgnore: skipAcceptance ? ['acceptance/**', 'local-supabase.spec.ts'] : [],
  outputDir: 'test-results',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    // service worker 會快取舊的建置，測試時不註冊
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: '390', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, hasTouch: true } },
    { name: '360', use: { ...devices['Desktop Chrome'], viewport: { width: 360, height: 800 }, hasTouch: true } },
    { name: '1280', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
  ],
  webServer: [
    {
      command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: false,
      timeout: 180_000,
      // 清空 Supabase 設定：.env.local 的正式專案不會被打包進測試用的建置
      // 需要登入、資料庫的測試用 e2e/localSupabase.ts 的 test，自己開連本機 Supabase 的開發伺服器
      env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '' },
    },
    // 開發伺服器：給用到範例畫面的驗收測試；只跑共用畫面測試時不啟動
    ...(skipAcceptance
      ? []
      : [
          {
            command: 'npx vite --port 4175 --strictPort',
            url: DEV_URL,
            reuseExistingServer: false,
            timeout: 120_000,
            env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '' },
          },
        ]),
  ],
})

import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.ts'

// 邏輯與元件測試：測試檔放在被測檔旁邊（*.test.ts、*.test.tsx）
// supabase/functions 的測試由 Deno 跑，e2e/ 由 Playwright 跑，這裡都不收
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      include: ['src/**/*.test.{ts,tsx}'],
      setupFiles: ['src/test/setup.ts'],
      restoreMocks: true,
    },
  }),
)

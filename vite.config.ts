import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // 新版下載好後先等待，使用者按「更新」或把 App 全部關掉再開才換上，避免填到一半的表單被重新整理
      registerType: 'prompt',
      // 第一次開啟的頁面也由 service worker 控制，按「更新」才會生效
      // 預設只快取 js、css、html，加上 woff2 離線時字型才不會變
      workbox: { clientsClaim: true, globPatterns: ['**/*.{js,css,html,woff2}'] },
      manifest: {
        id: '/',
        name: '存股小帳本',
        short_name: '存股小帳本',
        description: '記錄持股、股利與存股目標',
        lang: 'zh-Hant',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#070A12',
        theme_color: '#070A12',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})

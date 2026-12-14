# US-0.1 前端專案骨架與部署
> github-issue: https://github.com/ellaYang1227/stock-saving-tracker/issues/5
> 規劃：優先級 Must（M）｜Epic E0 專案基礎建設｜里程碑 Phase 1 · MVP

## 來源

- 存股 App 原型故事地圖 US-0.1：https://claude.ai/artifact/VNgBNpnM6MQ3eJtn7WYZr2
- 內文：github-issue-batch 建立的骨架，開始處理前用 github-issue 補齊

## 功能說明

開發者需要建好前端專案骨架並自動部署到 Cloudflare Pages，以便之後每張功能卡都能直接開發、上線預覽。

## 驗收條件

- [ ] AC1 以 React＋TypeScript＋Vite 建立專案，整合 Tailwind、TanStack Query、vite-plugin-pwa，Apache ECharts 採按需引入
- [ ] AC2 Cloudflare Pages 專案名稱定為 stock-saving-tracker（網址 stock-saving-tracker.pages.dev），建立前確認未被佔用；定案後不得更名（Passkey 的 RP ID 綁這個網域，改名會讓所有 Passkey 失效）
- [ ] AC3 推送到 main 自動部署正式站；PR 自動產生預覽網址
- [ ] AC4 PWA 可安裝到手機主畫面：有 manifest、圖示與 service worker，Lighthouse PWA 檢查通過
- [ ] AC5 環境變數（Supabase URL、anon key）由 Pages 設定注入，不寫進程式碼；提供 .env.example
- [ ] AC6 README 說明本機開發、建置與部署方式

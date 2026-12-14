# stock-saving-tracker

存股 App，React + Supabase PWA

## 技術

React、TypeScript、Vite、Tailwind CSS、React Router、TanStack Query、Apache ECharts、vite-plugin-pwa，部署在 Cloudflare Pages。

## 本機開發

需要 Node.js 24.15 以上的 24 版（版本寫在 `.nvmrc`）。

```
npm ci
npm run dev
```

打開終端機顯示的網址（預設 http://localhost:5173）。

### 環境變數

把 `.env.example` 複製成 `.env.local` 再填值；`.env.local` 不進版控。Supabase 專案建立前可以先不填，App 一樣能執行。

| 名稱 | 用途 |
|---|---|
| `VITE_SUPABASE_URL` | Supabase 專案網址 |
| `VITE_SUPABASE_ANON_KEY` | Supabase 公開金鑰 |

`VITE_` 開頭的值會打包進網頁，任何人都看得到，不要放 service role 等機密金鑰。

### 指令

| 指令 | 用途 |
|---|---|
| `npm run dev` | 開發伺服器（不啟用 service worker） |
| `npm run build` | 型別檢查並建置到 `dist/` |
| `npm run preview` | 在本機執行建置結果，可測 PWA |
| `npm run lint` | 用 ESLint 檢查程式碼；`npm run lint:fix` 自動修正 |
| `npm run lint:css` | 用 Stylelint 檢查樣式；`npm run lint:css:fix` 自動修正 |
| `npm run icons` | 修改 `docs/design/` 的圖示後，重新產生 `public/icons/` |

TypeScript 停在 6.0：檢查工具（typescript-eslint）還不支援 7，支援後再升級。

## 資料夾

| 位置 | 內容 |
|---|---|
| `src/app` | App 進入點、版面、分頁與路由 |
| `src/pages` | 頁面 |
| `src/features/<功能>` | 各功能的畫面與邏輯（開始做功能卡時建立） |
| `src/components`、`src/lib` | 共用元件與工具 |

圖表用 `src/components/EChart.tsx`，以 `React.lazy` 載入；新的圖表類型在 `src/lib/echarts.ts` 註冊。

## 部署

Cloudflare Pages 連接這個 repo：合併到 `main` 自動部署正式站 https://stock-saving-tracker.pages.dev ，每個 PR 有自己的預覽網址。

| 設定 | 值 |
|---|---|
| Project name | `stock-saving-tracker`（不能改名，Passkey 綁這個網域） |
| Production branch | `main` |
| Build command | `npm run build` |
| Build output directory | `dist` |
| 環境變數 | 同上表，Production 與 Preview 都要設 |

根目錄不要放 `404.html`，否則重新整理子頁面會變成 404。

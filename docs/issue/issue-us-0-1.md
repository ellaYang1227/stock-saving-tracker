# US-0.1 前端專案骨架與部署
> github-issue: https://github.com/ellaYang1227/stock-saving-tracker/issues/5
> 規劃：優先級 Must（M）｜Epic E0 專案基礎建設｜里程碑 Phase 1 · MVP

## 來源

- 存股 App 原型故事地圖 US-0.1：https://claude.ai/artifact/VNgBNpnM6MQ3eJtn7WYZr2
- 依據版本：main `c10f250`（repo 目前只有文件，還沒有程式碼）

## 功能說明

開發者需要建好前端專案骨架並自動部署到 Cloudflare Pages，以便之後每張功能卡都能直接開發、上線預覽。

- **主要流程**：本機開發 → 開 PR 自動產生預覽網址 → 合併到 `main` 自動部署正式站 → 手機加到主畫面使用

## 規則或規格

依據：本 issue 的驗收條件、原型、Cloudflare Pages 官方文件（[Git 整合](https://developers.cloudflare.com/pages/get-started/git-integration/)、[預覽部署](https://developers.cloudflare.com/pages/configuration/preview-deployments/)、[網址處理](https://developers.cloudflare.com/pages/configuration/serving-pages/)）

### App 資訊（manifest）

| 項目 | 值 |
|---|---|
| 主畫面名稱 | 「存股小帳本」 |
| 語言 | `zh-Hant` |
| 開啟方式 | 獨立視窗（`display: standalone`） |
| 圖示 | 由 `docs/design/app-icon.svg` 產生：192、512、maskable 512、Apple 180、瀏覽器分頁圖示 |

### 環境變數

| 名稱 | 用途 | 設定位置 |
|---|---|---|
| `VITE_SUPABASE_URL` | Supabase 專案網址 | 本機 `.env.local`、Cloudflare Pages |
| `VITE_SUPABASE_ANON_KEY` | Supabase 公開金鑰 | 同上 |

- Supabase 專案在 [#6](https://github.com/ellaYang1227/stock-saving-tracker/issues/6) 才建立，這張只定義名稱與 `.env.example`；還沒有值時，建置與開啟首頁都不能失敗
- `VITE_` 開頭的值會打包進網頁，任何人都看得到，service role 等機密金鑰不可以用這個開頭

## 做法與注意事項

- **套件**：用 npm，提交 `package-lock.json`。安裝時取當下的穩定版，並確認彼此相容（2026-12-14 查到 Vite 8、React 19、Tailwind 4、vite-plugin-pwa 2 的相依範圍相容）
- **TypeScript 版本**：用 6.0，typescript-eslint 還不支援 7
- **Node 版本**：用 `.nvmrc` 固定，本機與 Cloudflare 用同一個大版本
- **資料夾**：依功能分（`src/features/<功能>`），共用的放 `src/components`、`src/lib`
- **ECharts**：集中在一個模組註冊用到的圖表與元件，不整包引入；圖表所在的頁面延後載入
- **圖示**：原稿在 `assets/app-icon` 分支，帶進這張的分支。maskable 版另外做成滿版方形、主體縮進安全區：原稿有圓角，右上的錢幣也超出安全區，直接用會被 Android 裁到
- **網址處理**：不要在根目錄放 `404.html`，Cloudflare Pages 才會把重新整理的子頁面導回 App
- **更新**：service worker 有新版時要能換上，不會一直停在舊版
- **Cloudflare 設定**：只授權 stock-saving-tracker 這個 repo；建置指令 `npm run build`、輸出資料夾 `dist`。PR 開好後就連接，這時 `main` 還沒有程式碼，第一次正式站建置會失敗，合併後就會恢復

## 已確認

- 套件管理用 npm（2026-12-14 確認）
- App 圖示：藍色漸層底、白色長條、黃色錢幣（2026-12-14 確認）
- AC4 不用 Lighthouse，改用 Chrome 開發者工具與手機實測：新版 Lighthouse 已移除 PWA 檢查（2026-12-14 確認）
- 主畫面名稱用「存股」（2026-12-14 確認）；2026-12-15 改為「存股小帳本」
- 第一版畫面放底部五個分頁（總覽、股利、研究、試算、設定）的空頁面，路由用 React Router（2026-12-14 確認）
- 這張一併加上 ESLint 與 Stylelint，Stylelint 配合 Tailwind（2026-12-14 確認）
- PR 預覽網址先維持公開，知道網址的人都能打開；目前沒有任何資料（2026-12-14 確認）

## 驗收條件

- [x] AC1 以 React＋TypeScript＋Vite 建立專案，整合 Tailwind、TanStack Query、vite-plugin-pwa，Apache ECharts 採按需引入
- [x] AC2 Cloudflare Pages 專案名稱定為 stock-saving-tracker（網址 stock-saving-tracker.pages.dev），建立前確認未被佔用；定案後不得更名（Passkey 的 RP ID 綁這個網域，改名會讓所有 Passkey 失效）
- [x] AC3 推送到 main 自動部署正式站；PR 自動產生預覽網址
- [x] AC4 PWA 可安裝到手機主畫面：有 manifest、圖示與 service worker；Chrome 開發者工具 Application → Manifest 沒有錯誤，並實際在手機加到主畫面，圖示正確、能以獨立視窗打開
- [x] AC5 環境變數（Supabase URL、anon key）由 Pages 設定注入，不寫進程式碼；提供 .env.example
- [x] AC6 README 說明本機開發、建置與部署方式
- [x] AC7 有 ESLint（TypeScript、React）與 Stylelint（配合 Tailwind），`npm run lint`、`npm run lint:css` 都沒有錯誤與警告

## 驗收測試

環境：筆電 Chrome、一支手機（iPhone 用 Safari 或 Android 用 Chrome）

| 編號 | 前置條件 | 操作 | 預期結果 | 對應條件 |
|---|---|---|---|---|
| T1 | 重新 clone 的資料夾，沒有 `.env.local` | 照 README 執行 `npm ci` → `npm run dev`、`npm run build` | 兩個指令都成功，首頁可以打開，console 沒有錯誤 | AC1、AC5、AC6 |
| T2 | T1 建置完成 | 查看建置輸出 | ECharts 不在首頁的主要檔案裡，只包含有註冊的圖表 | AC1 |
| T3 | Cloudflare 已連接 repo | 查看 Pages 專案名稱與網址 | 名稱是 stock-saving-tracker，網址是 `stock-saving-tracker.pages.dev` | AC2 |
| T4 | 開著一個 PR | 推送一個 commit | 自動產生預覽網址，打得開 | AC3 |
| T5 | T4 的 PR | 合併到 `main` | 正式站自動更新成新內容 | AC3 |
| T6 | 正式站已部署 | 直接打開子頁面的網址並重新整理 | 顯示該頁面，不是 404 | AC3 |
| T7 | 正式站已部署 | Chrome 開發者工具 → Application → Manifest、Service workers | Manifest 沒有錯誤，service worker 已啟用 | AC4 |
| T8 | 手機打開正式站 | 加到主畫面 → 從主畫面打開 | 圖示與名稱正確、沒有被裁到，以獨立視窗打開，沒有網址列 | AC4 |
| T9 | 手機已安裝，正式站部署了新版 | 關掉 App 再重新打開；另外測一次不關掉，只切到別的 App 再切回來。出現「有新版本」後按「更新」 | 兩種都會出現「有新版本」，按「更新」後看到新版內容 | AC3、AC4 |
| T10 | repo 全部檔案 | 搜尋 Supabase 網址與金鑰 | 只有 `.env.example` 的變數名稱，沒有實際的值 | AC5 |
| T11 | T1 的資料夾 | 執行 `npm run lint`、`npm run lint:css`；再故意寫一處錯誤各跑一次 | 原本的程式都通過，故意寫的錯誤會被指出 | AC7 |

## 不在本次範圍

- Supabase 專案、資料表、Google 登入：[#6](https://github.com/ellaYang1227/stock-saving-tracker/issues/6)
- 在 PR 上自動執行檢查（型別、lint、建置）與排程：[#7](https://github.com/ellaYang1227/stock-saving-tracker/issues/7)
- 深色模式切換、多語系：US-9.3、US-9.5
- 各分頁的實際內容：各功能卡

## 相關

- Epic：[#4 E0 專案基礎建設](https://github.com/ellaYang1227/stock-saving-tracker/issues/4)

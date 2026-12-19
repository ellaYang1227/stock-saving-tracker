# US-0.2 Supabase 後端與登入設定
> github-issue: https://github.com/ellaYang1227/stock-saving-tracker/issues/6
> 規劃：優先級 Must（M）｜Epic E0 專案基礎建設｜里程碑 Phase 1 · MVP

## 來源

- 存股小帳本 原型故事地圖 US-0.2：https://claude.ai/artifact/VNgBNpnM6MQ3eJtn7WYZr2
- [PR #13 審查](https://github.com/ellaYang1227/stock-saving-tracker/pull/13#issuecomment-7697444037)追蹤事項：登入後返回的網址
- Supabase 官方文件（2026-12-14 查閱）：[API keys](https://supabase.com/docs/guides/api/api-keys)、[Securing your API](https://supabase.com/docs/guides/api/securing-your-api)、[Login with Google](https://supabase.com/docs/guides/auth/social-login/auth-google)、[Passkeys](https://supabase.com/docs/guides/auth/passkeys)、[Regions](https://supabase.com/docs/guides/platform/regions)
- 依據版本：main `7c3b321`

## 功能說明

開發者需要建立 Supabase 專案、資料表、RLS 權限與 Google 登入，以便資料只有本人看得到，功能卡可以直接存取資料。

## 規則或規格

### 專案

- 方案：Free（資料庫 500 MB、最多 2 個專案）；閒置約 7 天可能被暫停，由 [#7](https://github.com/ellaYang1227/stock-saving-tracker/issues/7) 定期呼叫避免
- 專案名稱 `stock-saving-tracker`，地區東京 `ap-northeast-1`。地區建立後不能直接更改

### 金鑰

| 名稱 | 內容 | 放哪裡 |
|---|---|---|
| `VITE_SUPABASE_URL` | 專案網址 | 本機 `.env.local`、Cloudflare Pages |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_` 開頭的公開金鑰 | 同上 |

- 原本預留的 `VITE_SUPABASE_ANON_KEY` 改名：Supabase 預計 2027 年初淘汰 `anon`、`service_role` 金鑰，新專案直接用新的 publishable 金鑰
- `sb_secret_` 開頭的金鑰與 Google 用戶端密鑰不放進 repo、前端與 Cloudflare Pages

### 資料表（第一階段）

只建關聯與主要欄位，其餘由功能卡以新的 migration 擴充。

| 資料表 | 內容 | 誰能讀 | 誰能寫 |
|---|---|---|---|
| `broker_accounts` | 券商帳戶 | 本人 | 本人 |
| `transactions` | 買賣紀錄：帳戶、標的、買賣別、日期、股數、單價、手續費、稅 | 本人 | 本人 |
| `dividends` | 個人的股利紀錄：帳戶、標的、發放日、金額、狀態 | 本人 | 本人 |
| `securities` | 標的：市場、代號、名稱、幣別 | 登入者 | 後端 |
| `prices` | 每日收盤價 | 登入者 | 後端 |
| `exchange_rates` | 每日匯率 | 登入者 | 後端 |

- 持股由 `transactions` 加總成 view，不另存資料表，避免和交易紀錄不一致。view 設 `security_invoker = true`，否則會繞過 RLS
- 使用者資料表都有 `user_id`，預設 `auth.uid()`，刪除帳號時一併刪除（`on delete cascade`，US-9.4 會用到）
- `transactions`、`dividends` 的帳戶必須屬於同一位使用者：以 `(account_id, user_id)` 複合外鍵限制
- 金額、股數、匯率用 `numeric`，不用浮點數；交易日、發放日用 `date`，不含時區

### 權限

- 每張表都啟用 RLS，並明確寫出 `grant`：新專案關閉「Automatically expose new tables」，沒有授權的表前端碰不到
- 使用者資料表只授權 `authenticated`，讀取、新增、修改、刪除都限 `user_id` 等於登入者
- 公開行情表只授權 `authenticated` 讀取，寫入只給後端（secret 金鑰）
- `anon`（未登入）沒有任何資料表權限

### 登入

- 只開 Google 登入，關閉 Email 與其他方式
- 任何 Google 帳號都能登入；要改成限定自己時，在 Supabase 關閉「Allow new users to sign up」即可，不用改程式
- 登入後返回首頁 `/`：其他沒有對應頁面的網址會被導回總覽（`src/app/App.tsx:18`），登入參數會消失
- Site URL：`https://stock-saving-tracker.pages.dev`；允許返回的網址另加 `http://localhost:5173/` 與 PR 預覽網址 `https://*.stock-saving-tracker.pages.dev/`
- Google 只要求 `openid`、`email`、`profile`，不需要 Google 審查敏感權限

## 做法與注意事項

- **migration**：用 Supabase CLI，檔案放 `supabase/migrations/`，先在本機 Docker（`npx supabase start`）驗證，再用 `npx supabase db push --remote` 套到正式專案；不在網頁上直接改資料表
- **權限測試**：放 `supabase/tests/`，用 pgTAP 測「兩個使用者互相看不到」與「未登入讀不到」
- **前端**：`src/lib/supabase.ts` 建立 client，沒有設定環境變數時不建立，首頁照常開啟（沿用 #5 的規則）；型別由 CLI 產生
- **畫面**：設定頁放最小的「用 Google 登入」「登出」與目前帳號；正式的登入畫面由 US-1.1 做
- **Passkey**：client 開啟實驗旗標；後台的 RP ID 填 `stock-saving-tracker.pages.dev`，有人綁定後不能改，綁定流程由 US-1.1、US-9.2 做
- **service worker**：登入與資料的回應不進快取
- `README.md`、`.env.example`、`src/vite-env.d.ts` 的變數名稱一併更新

### Ella 要自己操作的步驟

每一步開始前我會給詳細說明。密碼、secret 金鑰、Google 用戶端密鑰都不要貼到對話。

1. 註冊 Supabase，建立專案；資料庫密碼存在自己的密碼管理工具
2. 在 Google Cloud 建立登入用的用戶端，把 ID 與密鑰貼到 Supabase 後台
3. 在自己的終端機執行 `npx supabase login`
4. 把專案網址與 publishable 金鑰填到 Cloudflare Pages 與本機 `.env.local`

## 已確認

2026-12-14：

- App 以 Ella 自用為主，不對外推廣；其他人也可以用 Google 帳號登入，不關閉註冊。每個人只看得到自己的資料
- 地區用東京
- PR 預覽網址可以登入，和正式站共用同一份資料；開始記真實資料後，再決定要不要分開
- 持股不另建資料表，由交易紀錄計算

## 驗收條件

- [x] AC1 建立 Supabase 免費專案，資料表結構以 migration 檔納入 repo 版本控制
- [x] AC2 建立第一階段資料表（券商帳戶、交易、股利、標的、股價、匯率），持股由交易紀錄計算，欄位可在對應功能卡開發時再擴充
- [x] AC3 所有使用者資料表啟用 RLS，只能讀寫自己的資料；公開行情資料（標的、股價、匯率）僅允許後端寫入
- [x] AC4 開啟 Google 登入，回呼網址設為正式站、PR 預覽與本機開發網址
- [x] AC5 supabase-js 版本 ≥ 2.105.0，預留 Passkey（Beta）實驗旗標設定，實際綁定流程由 US-1.1／US-9.2 完成
- [ ] AC6 前端可登入、登出，並以登入者身分讀寫一筆測試資料；未登入時無法讀取任何使用者資料（部分驗證：登入後寫入一筆資料；預計 US-1.4 完成時確認）
- [x] AC7 環境變數改用 publishable 金鑰；repo 與前端打包檔沒有 secret 金鑰；沒有設定環境變數時仍能建置與開啟首頁

## 驗收測試

| 編號 | 前置條件 | 操作 | 預期結果 | 對應條件 |
|---|---|---|---|---|
| T1 | 本機 Docker 已啟動 | `npx supabase db reset` | 全部 migration 從頭套用成功 | AC1、AC2 |
| T2 | 已推送到正式專案 | `npx supabase migration list --remote` | 本機與正式專案的版本一致 | AC1 |
| T3 | 使用者 A、B 各有一筆資料 | 以 A 讀取、修改、刪除 B 的資料，並新增 `user_id` 為 B 的資料 | 讀不到、改不到、刪不到；新增被拒 | AC3 |
| T4 | A 登入 | 新增交易，帳戶用 B 的 | 被拒 | AC3 |
| T5 | A 登入 | 讀取、寫入 `prices` | 可以讀取，寫入被拒 | AC3 |
| T6 | 未登入 | 讀取每一張資料表與持股 view | 都被拒 | AC3、AC6 |
| T7 | 正式站、PR 預覽、本機各一次 | 用 Google 登入，再登出 | 回到首頁並顯示帳號；登出後清除 | AC4、AC6 |
| T8 | 手機主畫面的 App | 用 Google 登入，關掉再打開 | 登入成功，重開後仍是登入狀態 | AC6 |
| T9 | 已登入 | 新增一筆測試用券商帳戶，重新整理後刪除 | 重新整理後仍在，刪除後消失 | AC6 |
| T10 | Google 登入時按取消 | 回到 App | 顯示登入沒有完成，可以重試 | AC6 |
| T11 | 移除環境變數 | 建置並開啟首頁 | 正常開啟，不是空白 | AC7 |
| T12 | 建置完成 | 搜尋 repo 與 `dist/` 的 `sb_secret_`、`service_role` 金鑰 | 沒有任何金鑰的值 | AC7 |
| T13 | 登入過 | 檢查 service worker 的快取 | 沒有 Supabase 的回應 | AC6 |
| T14 | 已安裝套件 | 查 supabase-js 版本與 client 設定 | 版本 ≥ 2.105.0，Passkey 旗標已開 | AC5 |

## 不在本次範圍

- 正式的登入畫面與 Passkey 綁定：US-1.1、US-9.2
- 排程、行情抓取、避免專案暫停：[#7](https://github.com/ellaYang1227/stock-saving-tracker/issues/7)、US-8.1
- 除權息公告、配股與分割的資料表：US-8.2、US-2.14 開發時再加
- 刪除帳號：US-9.4
- 行情資料的授權：Tiingo 免費方案限個人使用，不能轉散布。其他人能登入時，US-8.1 接上行情前要先確認 Tiingo、FinMind 的條款，或改成只有自己看得到

## 相關

- [#5 US-0.1 前端專案骨架與部署](https://github.com/ellaYang1227/stock-saving-tracker/issues/5)

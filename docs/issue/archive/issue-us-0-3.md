# US-0.3 排程框架與 CI
> github-issue: https://github.com/ellaYang1227/stock-saving-tracker/issues/7
> 規劃：優先級 Must（M）｜Epic E0 專案基礎建設｜里程碑 Phase 1 · MVP

## 來源

- 存股小帳本 原型故事地圖 US-0.3：https://claude.ai/artifact/VNgBNpnM6MQ3eJtn7WYZr2
- [#6 US-0.2](https://github.com/ellaYang1227/stock-saving-tracker/issues/6)：免費專案閒置約 7 天會被暫停，由本卡定期呼叫避免
- 官方文件（2026-12-15 查閱）：[Supabase Cron](https://supabase.com/docs/guides/cron)、[Scheduling Edge Functions](https://supabase.com/docs/guides/functions/schedule-functions)、[Edge Function secrets](https://supabase.com/docs/guides/functions/secrets)、[GitHub Actions schedule](https://docs.github.com/actions/writing-workflows/choosing-when-your-workflow-runs/events-that-trigger-workflows#schedule)、[Protected branches](https://docs.github.com/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)
- 依據版本：main `dcfb116`

## 功能說明

開發者需要排程骨架（Supabase Cron 為主、GitHub Actions 備援）與 PR 自動檢查，以便之後的行情抓取有備援、免費專案不會閒置暫停，檢查沒過的程式碼不會合併進 main。

## 規則或規格

### 排程時段

Supabase Cron 用 UTC 設定，每天都跑（週末、國定假日是否抓取由 US-8.1 判斷）。

| 工作 | 台北時間 | Supabase（UTC） | 備援檢查（UTC，約 37 分鐘後） |
|---|---|---|---|
| 台股收盤 | 14:30 | 06:30 | 07:07 |
| 台股補抓 | 18:00 | 10:00 | 10:37 |
| 美股收盤 | 07:00 | 前一天 23:00 | 前一天 23:37 |
| 美股補抓 | 09:00 | 01:00 | 01:37 |
| 匯率 | 17:00 | 09:00 | 09:37 |

- 本卡只建骨架：每個工作執行後直接回報成功，抓取邏輯由 US-8.1 等功能卡實作

### 執行與備援

- Supabase Cron 呼叫 Edge Function，帶「排程密碼」；密碼不對時拒絕執行、不寫紀錄
- GitHub Actions 在每個時段後約 37 分鐘檢查（避開整點、半點，GitHub 在這些時間最容易延遲或跳過排程）：當天這個時段已有成功紀錄就略過；沒有（Supabase 沒跑或失敗）就補跑一次
- 「當天」指這個工作最近一次應該執行的時段在台北的日期：GitHub 排程可能延遲好幾個小時，跨過午夜時仍算前一天的時段（例如台北 01:53 才執行的台股收盤備援，對應前一天 14:30 的時段）。手動觸發時一樣以最近一次時段判斷：例如台北 10:00 手動跑匯率，檢查的是前一天 17:00 的時段，前一天已成功就回略過
- 備援每天都會連到 Supabase，同時避免免費專案閒置被暫停，不另外設定
- 可在 GitHub 手動觸發備援，用來測試

### 執行紀錄

- 新增執行紀錄表：工作、時段、來源（Supabase／GitHub）、成功或失敗、錯誤訊息、開始與結束時間
- 只有後端能寫入；使用者（登入或未登入）都讀不到
- 保留 90 天，每天自動刪除更舊的紀錄

### 通知

- 失敗通知從 GitHub Actions 發，沿用 `DISCORD_WEBHOOK_URL`
- 例外：每日檢查（issue #29）由 Edge Function `daily-check` 直接發 Discord，webhook 另外存在 Supabase 的 Edge Function secrets。每天台北 09:30 檢查前一天五個時段，有缺才通知；每週一另發過去 7 天的摘要。內容條列，成功 ✅、失敗 ❌
- 備援補跑後仍失敗、或連不到 Supabase 時通知；成功不通知（Supabase 失敗但補跑成功也不通知）
- 通知第一行沿用 `PROJECT_NAME`（存股小帳本）

### 金鑰

| 名稱 | 用途 | 存放位置 |
|---|---|---|
| 排程密碼 `CRON_SECRET` | Supabase Cron 與 GitHub Actions 呼叫 Edge Function 時驗證 | GitHub Secrets、Supabase Edge Function secrets、Supabase Vault |
| `DISCORD_WEBHOOK_URL` | 失敗通知、每日檢查 | GitHub Secrets（已設定）；Supabase Edge Function secrets（每日檢查用） |

- 不把 Supabase service role 金鑰放進 GitHub；Edge Function 寫紀錄用 Supabase 自動提供的伺服器端金鑰
- 行情 API key 由 US-8.1 存進 Supabase secrets
- 排程密碼由 Ella 產生並存放，不貼進對話、不進 repo

### PR 自動檢查

- PR 與推送到 main 時執行：ESLint、Stylelint、型別檢查與建置（`npm run build`），以及資料庫權限測試（本機 Supabase 跑 `supabase/tests/`）
- repo 已改為公開（2026-12-15），main 設定分支保護：上述檢查沒過不能合併，repo 管理員也一樣
- 分支保護要等本卡的檢查合併進 main、第一次跑過之後才能設定（之前設定會擋住所有 PR）

## 做法與注意事項

- Edge Function 部署與資料庫變更：Ella 先在自己的終端機執行一次 `npx supabase login`；之後每次部署或套用到正式專案前先問 Ella
- Supabase Cron 用 `pg_cron` 加 `pg_net` 呼叫 Edge Function，排程密碼從 Vault 讀取
- GitHub Actions 的排程可能延遲數小時（2026-12-16～17 實測 9～11 小時，也有一次沒有執行），備援以「當天這個時段有沒有成功紀錄」判斷，不依賴準時
- 本機與 CI 的資料庫測試需要 Docker；GitHub 的 Ubuntu 執行環境已內建

## 已確認

2026-12-15：

- repo 改為公開，讓「檢查沒過不能合併」可以強制執行
- PR 檢查包含資料庫權限測試
- 失敗通知只從 GitHub 發
- 用專用的排程密碼，不把 service role 金鑰放進 GitHub
- 每天都跑，假日判斷留給 US-8.1
- 備援在各時段後約 30 分鐘檢查，兼作防止專案暫停（2026-12-16 改為約 37 分鐘）
- 執行紀錄保留 90 天，只在失敗時通知
- Edge Function 先由 Ella 登入 CLI 後從筆電部署，不做 GitHub 自動部署
- 分支保護連 repo 管理員一起套用
- Supabase 失敗但備援補跑成功時不通知，只記在執行紀錄

2026-12-16：

- 備援改到各時段後約 37 分鐘，避開整點、半點（PR #23）

2026-12-17：

- 備援判斷「當天」改用這個工作最近一次應該執行的時段的台北日期，延遲跨過午夜仍算前一天（PR #27）
- 加每日檢查，由 Supabase 直接發 Discord，是「失敗通知只從 GitHub 發」的例外（issue #29）

## 驗收條件

- [x] AC1 建立 Supabase Edge Function 與 Cron 的排程骨架，五個時段依〈排程時段〉的台北時間執行，抓取邏輯由 US-8.1 等功能卡實作
- [ ] AC2 GitHub Actions 建立備援排程：當天該時段沒有成功紀錄時補跑；備援每天呼叫 Supabase，避免免費專案閒置被暫停（T5 觀察中：備援延遲問題 2026-12-17 由 PR #27 修正，預計 2026-12-18 查 12-17 之後的備援紀錄，日期正確就打勾）
- [x] AC3 每次執行記錄成功／失敗與時間，只有後端能寫入、使用者讀不到，保留 90 天；最後仍失敗時發 Discord 通知
- [x] AC4 PR 自動執行 lint、型別檢查、建置與資料庫權限測試，未通過不可合併（main 分支保護）
- [x] AC5 排程密碼存放在 GitHub Secrets 與 Supabase（Edge Function secrets、Vault），repo 與前端打包檔沒有排程密碼與 service role 金鑰；沒有密碼的呼叫被拒絕
- [x] 共同：README 補上排程、CI 與金鑰設定的說明

## 驗收測試

| 編號 | 前置條件 | 操作 | 預期 | 對應 |
|---|---|---|---|---|
| T1 | 已部署 | 查 Supabase 的 Cron 工作清單 | 五個工作，UTC 時間與〈排程時段〉相符 | AC1 |
| T2 | 已部署 | 等一個時段執行後查執行紀錄 | 有一筆來源 Supabase、成功的紀錄 | AC1、AC3 |
| T3 | 該時段已有成功紀錄 | 手動觸發 GitHub 備援 | 略過，不新增成功紀錄 | AC2 |
| T4 | 該時段沒有成功紀錄 | 手動觸發 GitHub 備援 | 補跑成功，新增一筆來源 GitHub 的紀錄 | AC2、AC3 |
| T5 | 部署一天後 | 查 GitHub Actions 紀錄 | 備援每天都有執行，連得到 Supabase | AC2 |
| T6 | 手動觸發時勾選「測試失敗通知」（會改用錯誤的排程密碼） | 手動觸發 GitHub 備援 | 呼叫被拒、不寫紀錄；Discord 收到失敗通知 | AC3、AC5 |
| T7 | 未登入與已登入 | 讀取執行紀錄表 | 都被拒 | AC3 |
| T8 | 有一筆 91 天前的紀錄 | 執行清理 | 被刪除，90 天內的保留 | AC3 |
| T9 | 開一個 lint 錯誤的 PR | 等檢查跑完 | 檢查失敗，合併按鈕無法使用，管理員也一樣 | AC4 |
| T10 | 開一個正常的 PR | 等檢查跑完 | 全部通過（含 54 項權限測試），可以合併 | AC4 |
| T11 | 建置完成 | 搜尋 repo 與 `dist/` 的排程密碼與 service role 金鑰 | 沒有任何值 | AC5 |

## 不在本次範圍

- 實際抓取台股、美股、匯率與假日判斷：US-8.1、US-8.2
- GitHub 自動部署 Edge Function：要在 GitHub 再存一組 Supabase 存取金鑰，穩定後再評估
- 行情 API key 的申請與存放：US-8.1

## 相關

- [#6 US-0.2 Supabase 後端與登入設定](https://github.com/ellaYang1227/stock-saving-tracker/issues/6)
- [#5 US-0.1 前端專案骨架與部署](https://github.com/ellaYang1227/stock-saving-tracker/issues/5)

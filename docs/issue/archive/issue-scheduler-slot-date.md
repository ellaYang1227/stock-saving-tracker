# scheduler：備援延遲跨過午夜時，把前一天的時段算成當天
> github-issue: https://github.com/ellaYang1227/stock-saving-tracker/issues/26

## 來源

- US-0.3 T5 觀察（2026-12-16～17）：GitHub 備援改到各時段後約 37 分鐘（[PR #23](https://github.com/ellaYang1227/stock-saving-tracker/pull/23)）後有自動觸發，但延遲 9～11 小時
- 依據版本：`main` `c82f2b5`

## 問題描述

`supabase/functions/scheduler/index.ts:54` 用「執行當下的台北日期」當 `slot_date`。GitHub 備援延遲跨過台北午夜時，前一天的時段會被當成當天的工作執行，寫進一筆當天的「成功」。

正式環境 `job_runs` 實際紀錄（台北時間）：

| 時段 | 預定 | 實際執行 | 寫入的 `slot_date` | 應該是 |
|---|---|---|---|---|
| 美股補抓 us-retry | 12-16 09:37 | 12-16 20:51 | （略過，判斷正確） | 2026-12-16 |
| 台股收盤 tw-close | 12-16 15:07 | 12-17 01:53 | 2026-12-17（id 10） | 2026-12-16 |
| 匯率 fx | 12-16 17:37 | 12-17 03:37 | 2026-12-17（id 11） | 2026-12-16 |
| 台股補抓 tw-retry | 12-16 18:37 | 12-17 04:01 | 2026-12-17（id 12） | 2026-12-16 |
| 美股收盤 us-close | 12-17 07:37 | 沒有執行 | — | — |

同一段時間 Supabase Cron 五個時段都準時成功（id 5～9、13、14）。

## 影響

- **當天沒有備援**：12-17 的 tw-close、fx、tw-retry 已經有「成功」紀錄，當天 Supabase 就算失敗，備援也會判定已成功而略過
- **之後會抓錯資料**：US-8.1 等功能卡加上真正的抓取後，半夜 01:53 會去抓「12-17 收盤價」，抓到的不是收盤資料
- 只影響備援（`mode: backup`）延遲跨日的情況；Supabase Cron 準時執行，算出的日期本來就對

## 規則或規格

- 排程時段以台北時間為準（`docs/issue/issue-us-0-3.md`〈排程時段〉）：us-close 07:00、us-retry 09:00、tw-close 14:30、fx 17:00、tw-retry 18:00
- `slot_date` 是「這次執行屬於哪一天的時段」，備援以「同一天、同一個工作有沒有成功」判斷（`supabase/migrations/20261215010000_create_scheduler.sql:7-8`）

## 建議做法

- `slot_date` 改成「這個工作最近一次應該執行的時段」的台北日期：現在的台北時間已過當天的時段時間就是今天，還沒到就是昨天。例如 12-17 01:53 執行 tw-close，最近一次時段是 12-16 14:30，`slot_date` 是 2026-12-16
- 時段時間寫成一份對照表（和 `JOBS` 放在一起），Supabase Cron 與備援共用同一個算法
- migration 第 7 行的註解「執行當下的台北日期」改成新的意思（只改註解，不改結構，要用新的 migration 改 `comment on column` 或只在文件說明，待確認）

## 驗收條件

- [x] AC1 備援在時段當天執行時，`slot_date` 是當天（行為不變）
- [x] AC2 備援延遲跨過台北午夜、還沒到隔天同一時段時，`slot_date` 是前一天；前一天已成功就回 `skipped`
- [x] AC3 Supabase Cron 準時執行時，`slot_date` 和現在相同
- [x] AC4 部署到正式環境
- [x] AC5 正式環境 id 10～12 這三筆錯誤日期的紀錄已處理（2026-12-17 改成 `failed` 並在 `message` 註明原因）
- [x] 共同：`npm run lint` 通過；`docs/issue/issue-us-0-3.md` 說明備援如何判斷時段日期

## 驗收測試

| 編號 | 操作 | 預期 | 對應 |
|---|---|---|---|
| T1 | 本機以 backup 模式送 tw-close，台北時間 15:07 | `slot_date` 為當天 | AC1 |
| T2 | 同上，台北時間隔天 01:53（可用注入時間的單元測試） | `slot_date` 為前一天；前一天已成功時回 `skipped` | AC2 |
| T3 | us-close 在台北 07:00、us-retry 在 09:00 執行 | `slot_date` 為當天 | AC3 |
| T4 | 部署後觀察一天，GitHub 備援的 log 與 `job_runs` | 延遲的備援對應到正確日期，不再出現提前寫入隔天的成功 | AC2、AC4 |

## 待確認

- id 10～12 這三筆錯誤紀錄要刪除，還是改成 `failed` 留著備查（會寫入正式資料庫，要 Ella 同意）
- migration 註解要不要用新的 migration 更新，還是只改文件
- 延遲太久（例如超過 12 小時）的備援要不要直接略過並通知，而不是補跑

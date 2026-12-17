# 排程每日檢查：前一天有時段沒有成功紀錄時通知 Discord
> github-issue: https://github.com/ellaYang1227/stock-saving-tracker/issues/29

## 來源

- Ella 2026-12-17 決定加上每日檢查，採方案 A（由 Supabase Cron 檢查、Edge Function 直接發 Discord）
- 背景：GitHub 備援 2026-12-16～17 延遲 9～11 小時，12-17 07:37 那次沒有執行；GitHub 沒跑、或延遲很久時，現在沒有任何通知（見 issue #26）
- 依據版本：`main` `c853fc1`

## 功能說明

每天固定時間檢查前一天（台北日期）五個時段有沒有成功紀錄，缺了就通知 Discord，列出缺哪幾個。補上「GitHub 備援沒跑或延遲很久」時沒有通知的缺口。

## 規則或規格

- 檢查時間：台北每天 09:30（UTC 01:30），由 Supabase Cron 觸發，在美股補抓（09:00）之後
- 檢查範圍：前一天台北日期的 `tw-close`、`tw-retry`、`us-close`、`us-retry`、`fx`，各有沒有 `status = 'success'` 的 `job_runs`（`slot_date` 為前一天，見 issue #26 的時段日期定義）
- 全部都有成功時不通知；有缺的才通知，內容第一行是專案名稱（沿用 `PROJECT_NAME`「存股小帳本」），接著列出日期與缺少的工作
- 檢查本身失敗（查不到資料庫、發 Discord 失敗）時回非 200，記在 Edge Function 的 log
- 呼叫要帶排程密碼 `x-cron-secret`，和 scheduler 一樣；密碼不對拒絕
- Discord webhook 存成 Edge Function 的 secret `DISCORD_WEBHOOK_URL`，由 Ella 用 `npx supabase secrets set` 設定（webhook 不進 repo、不進前端）
- Supabase 整個掛掉時這個檢查也不會跑，這種情況仍靠 GitHub 備援「連不到 Supabase 就通知」

## 已確認

2026-12-17：

- 採方案 A：Supabase Cron 檢查、Edge Function 直接發 Discord。改變 2026-12-15「失敗通知只從 GitHub 發、Supabase 不另外存 webhook」的決定，每日檢查是例外
- 檢查時間台北 09:30、全部成功不通知（Ella 未提出異議的預設值）

## 建議做法

- 新增 Edge Function `daily-check`（或在 scheduler 加一個工作，待實作時決定），查前一天五個時段的成功紀錄
- 新的 migration 加 Cron `daily-check`（`30 1 * * *`）呼叫它；`supabase/tests/scheduler.test.sql` 的排程清單一起更新
- `docs/issue/issue-us-0-3.md`〈通知〉、〈環境變數〉、README 的部署與 Secret 說明同步；規格紀錄補 2026-12-17 一筆

## 驗收條件

- [ ] AC1 前一天五個時段都有成功紀錄時，不發通知
- [ ] AC2 前一天有任一時段沒有成功紀錄時，Discord 收到通知，列出日期與缺少的工作
- [ ] AC3 排程密碼不對時拒絕，不查資料、不通知
- [ ] AC4 Supabase Cron 每天台北 09:30 觸發；權限測試涵蓋新的排程
- [ ] AC5 `DISCORD_WEBHOOK_URL` 只存在 Supabase 的 secret，不進 repo
- [ ] 共同：`npx supabase test db` 通過；README、`docs/issue/issue-us-0-3.md`、規格紀錄同步；合併後推 migration、部署 Function、設定 secret（先問 Ella）

## 驗收測試

| 編號 | 操作 | 預期 | 對應 |
|---|---|---|---|
| T1 | 本機準備前一天五筆 success，呼叫 daily-check | 回 200、沒有發通知 | AC1 |
| T2 | 本機前一天只有四筆 success（少 fx），呼叫 daily-check（webhook 指向測試用的接收端） | 回 200，送出的內容列出日期與 fx | AC2 |
| T3 | 錯誤的排程密碼 | 回 401，沒有查資料、沒有通知 | AC3 |
| T4 | `npx supabase test db` | 排程清單含 `daily-check` 的 `30 1 * * *` | AC4 |
| T5 | 部署後隔天 09:30 看 Function log；故意少一筆時看 Discord | 全部成功時沒有通知；缺的時候收到 | AC2、AC4 |

## 待確認

- 做成獨立的 Edge Function，還是 scheduler 的一個工作
- 前一天全部成功時要不要偶爾發一則「正常」（例如每週一次），確認檢查本身有在跑

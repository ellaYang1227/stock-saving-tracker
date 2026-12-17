# 排程每日檢查：前一天有時段沒有成功紀錄時通知 Discord
> github-issue: https://github.com/ellaYang1227/stock-saving-tracker/issues/29

## 來源

- Ella 2026-12-17 決定加上每日檢查，採方案 A（由 Supabase Cron 檢查、Edge Function 直接發 Discord）
- 背景：GitHub 備援 2026-12-16～17 延遲 9～11 小時，12-17 07:37 那次沒有執行；GitHub 沒跑、或延遲很久時，現在沒有任何通知（見 issue #26）
- 依據版本：`main` `c853fc1`

## 功能說明

每天固定時間檢查前一天（台北日期）五個時段有沒有成功紀錄，缺了就通知 Discord；每週一另外發一則過去 7 天的摘要，確認檢查本身有在跑。補上「GitHub 備援沒跑或延遲很久」時沒有通知的缺口。

## 規則或規格

- 檢查時間：台北每天 09:30（UTC 01:30），由 Supabase Cron 觸發，在美股補抓（09:00）之後
- 檢查範圍：前一天台北日期的 `tw-close`、`tw-retry`、`us-close`、`us-retry`、`fx`，各有沒有 `status = 'success'` 的 `job_runs`（`slot_date` 為前一天，見 issue #26 的時段日期定義）
- 「成功」：該工作在前一天的時段有一筆 `status = 'success'` 的 `job_runs`，Supabase Cron 或 GitHub 備援都算
- 每日：全部成功時不通知；有缺的才通知
- 每週一（同一次 09:30 檢查）：另外發過去 7 天（前一天往回 7 天）的摘要，全部成功也發
- 通知格式：第一行是專案名稱（沿用 `PROJECT_NAME`「存股小帳本」），第二行標題，接著每項一列條列，成功在後面加 ✅、失敗（沒有成功紀錄）加 ❌

  每日（有缺時）：

  ```
  存股小帳本
  排程每日檢查 2026-12-16
  - 美股收盤 07:00 ✅
  - 美股補抓 09:00 ✅
  - 台股收盤 14:30 ✅
  - 匯率 17:00 ❌
  - 台股補抓 18:00 ✅
  ```

  每週一：

  ```
  存股小帳本
  排程每週摘要 2026-12-08～2026-12-14
  - 12-08 ✅
  - 12-09 ❌ 匯率
  - 12-10 ✅
  …
  ```

  每週摘要一天一列，五個都成功是 ✅，有缺是 ❌ 並列出缺的工作
- 檢查本身失敗（查不到資料庫、發 Discord 失敗）時回非 200，記在 Edge Function 的 log
- 呼叫要帶排程密碼 `x-cron-secret`，和 scheduler 一樣；密碼不對拒絕
- Discord webhook 存成 Edge Function 的 secret `DISCORD_WEBHOOK_URL`，由 Ella 用 `npx supabase secrets set` 設定（webhook 不進 repo、不進前端）
- Supabase 整個掛掉時這個檢查也不會跑，這種情況仍靠 GitHub 備援「連不到 Supabase 就通知」

## 已確認

2026-12-17：

- 採方案 A：Supabase Cron 檢查、Edge Function 直接發 Discord。改變 2026-12-15「失敗通知只從 GitHub 發、Supabase 不另外存 webhook」的決定，每日檢查是例外
- 檢查時間台北 09:30；每日全部成功不通知
- 做成獨立的 Edge Function `daily-check`，不放進 scheduler
- 每週一發過去 7 天的摘要，全部成功也發
- 通知內容條列，一項一列，成功加 ✅、失敗加 ❌

## 建議做法

- 新增 Edge Function `daily-check`，查前一天（週一另查 7 天）的成功紀錄，時段名稱與時間沿用 `scheduler/slots.ts`
- 新的 migration 加 Cron `scheduler-daily-check`（`30 1 * * *`）呼叫它；`supabase/tests/scheduler.test.sql` 的排程清單一起更新
- `docs/issue/issue-us-0-3.md`〈通知〉、〈環境變數〉、README 的部署與 Secret 說明同步；規格紀錄補 2026-12-17 一筆

## 驗收條件

- [x] AC1 前一天五個時段都有成功紀錄時，不發通知
- [ ] AC2 前一天有任一時段沒有成功紀錄時，Discord 收到條列通知：五個工作各一列，成功 ✅、失敗 ❌（下次出現缺漏時確認：單元測試已通過，只有前一天有缺才會發）
- [ ] AC6 每週一 09:30 發過去 7 天的摘要，一天一列，全部成功 ✅、有缺 ❌ 並列出缺的工作；全部成功也發（待 2026-12-21 確認：週一第一次每週摘要）
- [x] AC3 排程密碼不對時拒絕，不查資料、不通知
- [ ] AC4 Supabase Cron 每天台北 09:30 觸發；權限測試涵蓋新的排程（2026-12-18 09:30 第一次觸發，查 Function log 後打勾）
- [x] AC5 `DISCORD_WEBHOOK_URL` 只存在 Supabase 的 secret，不進 repo
- [x] 共同：`npx supabase test db` 通過；README、`docs/issue/issue-us-0-3.md`、規格紀錄同步；合併後推 migration、部署 Function、設定 secret（先問 Ella）

## 驗收測試

| 編號 | 操作 | 預期 | 對應 |
|---|---|---|---|
| T1 | 本機準備前一天五筆 success，呼叫 daily-check | 回 200、沒有發通知 | AC1 |
| T2 | 本機前一天只有四筆 success（少 fx），呼叫 daily-check（webhook 指向測試用的接收端） | 回 200，送出的內容五列，匯率是 ❌、其他 ✅ | AC2 |
| T6 | 以注入日期的單元測試，讓檢查日是週一，7 天中有一天少 fx | 摘要七列，那天 ❌ 匯率，其他 ✅ | AC6 |
| T3 | 錯誤的排程密碼 | 回 401，沒有查資料、沒有通知 | AC3 |
| T4 | `npx supabase test db` | 排程清單含 `scheduler-daily-check` 的 `30 1 * * *` | AC4 |
| T5 | 部署後隔天 09:30 看 Function log；故意少一筆時看 Discord | 全部成功時沒有通知；缺的時候收到 | AC2、AC4 |

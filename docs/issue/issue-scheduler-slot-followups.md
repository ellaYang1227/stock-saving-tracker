# scheduler：時段日期的後續整理（migration 註解、延遲超過 24 小時、時段設定分散三處）
> github-issue: https://github.com/ellaYang1227/stock-saving-tracker/issues/28

## 來源

- [PR #27 審查](https://github.com/ellaYang1227/stock-saving-tracker/pull/27#issuecomment-7793875875) 追蹤事項；issue #26〈待確認〉（2026-12-17）
- 依據版本：`fix/issue-26-scheduler-slot-date` `111a414`（PR #27 合併前）

## 現況

PR #27 把 `slot_date` 改成「這個工作最近一次應該執行的時段」的台北日期（`supabase/functions/scheduler/slots.ts`）。審查時留下三件和它相關、但不在 PR #27 處理的事：

| 項目 | 位置 | 現況 |
|---|---|---|
| 欄位註解過時 | `supabase/migrations/20261215010000_create_scheduler.sql:7` | 註解寫「執行當下的台北日期」，和新的意思不符 |
| 延遲超過 24 小時 | `supabase/functions/scheduler/slots.ts:22-23` | 備援延遲到過了隔天同一時段時，會被算成隔天的時段，可能替隔天補跑或略過 |
| 時段時間寫在三處 | `slots.ts` 的 `SLOT_TIMES`、`supabase/migrations/20261215010000_create_scheduler.sql:60-64` 的 cron、`.github/workflows/scheduler-backup.yml:9-13` 的 cron | 改時段時要三處一起改，漏改不會有任何提示 |

## 建議做法

- 欄位註解：新的 migration 加 `comment on column public.job_runs.slot_date is '…'`，寫明是「這次執行所屬時段的台北日期」（不改舊 migration）
- 延遲超過 24 小時：備援帶上「預定的時段」或檢查延遲時間，超過門檻（候選：12 或 24 小時，待確認）就不補跑、回報失敗讓 Discord 通知
- 時段設定：在 `slots.ts` 的 `SLOT_TIMES` 註解標出另外兩處；或在 `supabase/tests/` 加一個測試比對 `cron.job` 的排程與時段表（待確認）

## 驗收條件

- [ ] AC1 `job_runs.slot_date` 的資料庫註解說明是「所屬時段的台北日期」
- [ ] AC2 備援延遲超過門檻時不補跑，回非 200，GitHub 會通知 Discord
- [ ] AC3 改時段時有明確的指引或測試，三處不一致時看得出來
- [ ] 共同：`npx supabase test db` 通過；有新 migration 時推到正式專案（先問 Ella）

## 驗收測試

| 編號 | 操作 | 預期 | 對應 |
|---|---|---|---|
| T1 | 本機 `db reset` 後查 `col_description` | 看到新的註解 | AC1 |
| T2 | 以注入時間的測試，讓 tw-close 備援在時段後超過門檻才執行 | 不補跑、回非 200 | AC2 |
| T3 | 故意把 `SLOT_TIMES` 和 cron 改成不一致 | 測試失敗或註解指引看得到另外兩處 | AC3 |

## 待確認

- 延遲門檻是 12 還是 24 小時；超過時只通知，還是也寫一筆 failed 紀錄
- 時段一致性用註解指引就好，還是要加測試

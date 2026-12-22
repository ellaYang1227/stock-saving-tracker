# scheduler：時段日期的後續整理（migration 註解、延遲超過 24 小時、時段設定分散三處、CI 跑 Deno 測試）
> github-issue: https://github.com/ellaYang1227/stock-saving-tracker/issues/28

## 來源

- [PR #27 審查](https://github.com/ellaYang1227/stock-saving-tracker/pull/27#issuecomment-7793875875) 追蹤事項；issue #26〈待確認〉（2026-12-17）
- [PR #31 審查](https://github.com/ellaYang1227/stock-saving-tracker/pull/31#issuecomment-7795594482) 追蹤事項（2026-12-17）
- 依據版本：`main` `aa08248`（PR #31 合併後）

## 現況

PR #27 把 `slot_date` 改成「這個工作最近一次應該執行的時段」的台北日期（`supabase/functions/scheduler/slots.ts`）。PR #27 審查留下三件、PR #31 審查留下一件相關、但還沒處理的事：

| 項目 | 位置 | 現況 |
|---|---|---|
| 欄位註解過時 | `supabase/migrations/20261215010000_create_scheduler.sql:7` | 註解寫「執行當下的台北日期」，和新的意思不符 |
| 延遲超過 24 小時 | `supabase/functions/scheduler/slots.ts:33-38` | 備援延遲到過了隔天同一時段時，會被算成隔天的時段，可能替隔天補跑或略過 |
| Edge Function 的測試與型別檢查沒有在 CI 跑 | `supabase/functions/scheduler/slots.test.ts`、`supabase/functions/daily-check/report.test.ts`、`.github/workflows/ci.yml` | 只能在有 Deno 的電腦手動跑；`index.ts` 用到 Deno 與 `npm:` 匯入，至今沒做過型別檢查（PR #31 審查追蹤事項） |
| 時段時間寫在三處 | `slots.ts` 的 `SLOT_TIMES`、`supabase/migrations/20261215010000_create_scheduler.sql:60-64` 的 cron、`.github/workflows/scheduler-backup.yml:9-13` 的 cron | 改時段時要三處一起改，漏改不會有任何提示 |

## 建議做法

- 欄位註解：新的 migration 加 `comment on column public.job_runs.slot_date is '…'`，寫明是「這次執行所屬時段的台北日期」（不改舊 migration）
- 延遲超過 24 小時：備援帶上「預定的時段」或檢查延遲時間，超過 12 小時就不補跑，回非 200 讓 Discord 通知，不寫 failed 紀錄
- 時段設定：加一個 Deno 測試，讀 migration 的 Cron 與 `scheduler-backup.yml` 的排程，和 `SLOT_TIMES` 比對
- CI：「lint 與建置」加 Deno（例如 `denoland/setup-deno`），跑 `deno test supabase/functions` 與 `deno check supabase/functions/*/index.ts`。加在必過的「lint 與建置」

## 驗收條件

- [x] AC1 `job_runs.slot_date` 的資料庫註解說明是「所屬時段的台北日期」
- [ ] AC2 備援延遲超過 12 小時時不補跑、不寫紀錄，回非 200，GitHub 會通知 Discord（未驗：判斷與回應由單元測試 T2 驗過，合併前在本機與 CI 都通過；Discord 通知要等 GitHub 備援真的晚超過 12 小時才看得到，不在正式環境故意製造延遲。哪天 Discord 收到「備援晚了超過 12 小時，沒有補跑」的通知時回來勾，並補驗收紀錄；目前掛「待驗收」，2026-12-22）
- [x] AC3 三處時段（`SLOT_TIMES`、migration 的 Cron、`scheduler-backup.yml`）不一致時測試失敗
- [x] AC4 「lint 與建置」會跑 Edge Function 的單元測試與型別檢查，失敗時擋合併
- [x] 共同：`npx supabase test db` 通過；有新 migration 時推到正式專案（先問 Ella）；做完 AC4 後更新 README〈測試〉表「CI 不跑」的說明

## 驗收測試

| 編號 | 操作 | 預期 | 對應 |
|---|---|---|---|
| T1 | 本機 `db reset` 後查 `col_description` | 看到新的註解 | AC1 |
| T2 | 以注入時間的測試，讓 tw-close 備援在時段後 11 小時 59 分、12 小時 1 分執行 | 前者照常補跑；後者判定超過門檻、不補跑 | AC2 |
| T3 | 故意把 `SLOT_TIMES`、migration 的 Cron、`scheduler-backup.yml` 其中一處改成不一致 | 測試失敗，訊息指出哪個工作、哪一處 | AC3 |
| T4 | 開 PR 時故意讓 `report.test.ts` 的一個預期值錯 | CI 失敗 | AC4 |

## 已確認

- 延遲門檻 12 小時；超過時只通知，不寫 failed 紀錄（Ella，2026-12-19）
- 時段一致性加測試，比對三處（Ella，2026-12-19）
- Edge Function 的測試與型別檢查加在必過的「lint 與建置」（Ella，2026-12-19）
- 在 GitHub 手動執行不受 12 小時門檻限制，照常補跑（Ella，2026-12-22，PR #47 審查）
- 備援晚超過 24 小時判斷不出來（會算成隔天的時段），列為已知限制，由每日檢查報缺（Ella，2026-12-22，PR #47 審查）

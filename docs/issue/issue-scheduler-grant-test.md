# 資料庫權限測試：抓得到新資料表漏授權給 service_role
> github-issue: https://github.com/ellaYang1227/stock-saving-tracker/issues/19

## 來源
- [PR #17 審查](https://github.com/ellaYang1227/stock-saving-tracker/pull/17) O2（2026-12-15）
- 依據版本：`feat/issue-7-scheduler-ci` `11d8273`

## 現況
- 正式專案關閉了「Automatically expose new tables」，新資料表不會自動授權給 `service_role`。2026-12-15 部署 `job_runs` 時就因此在正式環境寫入失敗（permission denied），補了 `20261215063000_grant_job_runs_to_service_role.sql` 才修好
- 本機與 CI 的 Supabase 預設會自動授權，`supabase/tests/scheduler.test.sql` 的「後端有明確的讀寫權限」在本機永遠通過，抓不到這類漏寫

## 建議做法
- 讓本機與 CI 的權限行為和正式專案一致，例如在第一個 migration 之前（或測試開頭）收回 public schema 對 `anon`、`authenticated`、`service_role` 的預設權限，再由各 migration 明確 grant
- 或在 README〈疑難排解〉與〈資料庫〉寫明「新資料表要明確 grant 給 service_role」，並在 code-reviewer 標準加一項

## 驗收條件
- [ ] AC1 新增資料表時忘了 grant 給 `service_role`，`npx supabase test db`（本機與 CI）會失敗
- [ ] AC2 目前所有資料表的測試仍全部通過

## 驗收測試
| 編號 | 操作 | 預期 | 對應 |
|---|---|---|---|
| T1 | 在分支上暫時拿掉 `job_runs` 對 service_role 的 grant，跑 `npx supabase test db` | 測試失敗 | AC1 |
| T2 | 還原後再跑 | 全部通過 | AC2 |

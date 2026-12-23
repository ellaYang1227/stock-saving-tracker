-- slot_date 的意思在 PR #27 改了，原本的建表註解已過時（舊 migration 不改，在這裡補資料庫註解）
comment on column public.job_runs.slot_date is '這次執行所屬時段的台北日期：最近一次應該執行的時段落在哪一天。GitHub 備援延遲跨過午夜時仍算回時段那天';
-- 測試用：驗 #53 AC7「既有：」擋修改（不合併）

-- 正式專案關閉了「Automatically expose new tables」，新資料表不會自動授權給 service_role
-- 排程程式以 service_role 寫入執行紀錄，要明確授權（同 create_initial_tables 的做法）

grant select, insert, update, delete on public.job_runs to service_role;

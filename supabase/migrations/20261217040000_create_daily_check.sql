-- 每日檢查：Supabase Cron 每天台北 09:30（UTC 01:30）呼叫 Edge Function daily-check，
-- 前一天有工作沒有成功紀錄時由它直接通知 Discord（issue #29）

-- 網址與排程密碼沿用 Vault 的 project_url、cron_secret（同 call_scheduler）
create function private.call_daily_check()
returns bigint
language sql
set search_path = ''
as $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url')
      || '/functions/v1/daily-check',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 10000
  )
$$;

select cron.schedule('scheduler-daily-check', '30 1 * * *', $$select private.call_daily_check()$$);

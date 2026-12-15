-- 排程：執行紀錄、Supabase Cron 定時呼叫 Edge Function、每天清除 90 天前的紀錄
-- Cron 用 UTC；對照的台北時間見 docs/issue/issue-us-0-3.md〈排程時段〉

create table public.job_runs (
  id bigint generated always as identity primary key,
  job text not null check (job in ('tw-close', 'tw-retry', 'us-close', 'us-retry', 'fx')),
  -- 執行當下的台北日期，備援以「同一天、同一個工作有沒有成功」判斷
  slot_date date not null,
  source text not null check (source in ('supabase', 'github')),
  status text not null default 'running' check (status in ('running', 'success', 'failed')),
  message text,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);

create index job_runs_job_slot_date_idx on public.job_runs (job, slot_date);
create index job_runs_started_at_idx on public.job_runs (started_at);

-- 沒有任何 policy：使用者讀寫不到，只有後端的伺服器端金鑰可以
alter table public.job_runs enable row level security;
revoke all on public.job_runs from anon, authenticated;

-- 只給排程用的函式放在不對外開放的 schema
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create function private.delete_old_job_runs()
returns integer
language sql
set search_path = ''
as $$
  with deleted as (
    delete from public.job_runs where started_at < now() - interval '90 days' returning 1
  )
  select count(*)::integer from deleted
$$;

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- 網址與排程密碼放在 Vault（名稱 project_url、cron_secret），由 Ella 在正式專案設定；
-- 沒設定時呼叫會失敗，由 GitHub 備援補跑並通知
create function private.call_scheduler(job text)
returns bigint
language sql
set search_path = ''
as $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url')
      || '/functions/v1/scheduler',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    ),
    body := jsonb_build_object('job', job, 'source', 'supabase'),
    timeout_milliseconds := 10000
  )
$$;

select cron.schedule('scheduler-tw-close', '30 6 * * *', $$select private.call_scheduler('tw-close')$$);
select cron.schedule('scheduler-tw-retry', '0 10 * * *', $$select private.call_scheduler('tw-retry')$$);
select cron.schedule('scheduler-us-close', '0 23 * * *', $$select private.call_scheduler('us-close')$$);
select cron.schedule('scheduler-us-retry', '0 1 * * *', $$select private.call_scheduler('us-retry')$$);
select cron.schedule('scheduler-fx', '0 9 * * *', $$select private.call_scheduler('fx')$$);
-- 台北時間 04:00
select cron.schedule('delete-old-job-runs', '0 20 * * *', $$select private.delete_old_job_runs()$$);

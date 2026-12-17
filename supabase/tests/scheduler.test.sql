begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

select ok((select relrowsecurity from pg_class where oid = 'public.job_runs'::regclass), 'job_runs 啟用 RLS');
select ok(has_table_privilege('service_role', 'public.job_runs', 'INSERT, UPDATE, SELECT'), '後端有明確的讀寫權限');

-- 排程時段（UTC），對照 https://github.com/ellaYang1227/stock-saving-tracker/issues/7〈排程時段〉
select results_eq(
  $$select jobname, schedule from cron.job order by jobname$$,
  $$values ('delete-old-job-runs', '0 20 * * *'), ('scheduler-daily-check', '30 1 * * *'), ('scheduler-fx', '0 9 * * *'),
    ('scheduler-tw-close', '30 6 * * *'), ('scheduler-tw-retry', '0 10 * * *'),
    ('scheduler-us-close', '0 23 * * *'), ('scheduler-us-retry', '0 1 * * *')$$,
  '五個排程、每日檢查與清理的時間');

-- 後端可以寫入
set local role service_role;
select lives_ok(
  $$insert into public.job_runs (job, slot_date, source, status, started_at) values
    ('fx', '2026-01-01', 'supabase', 'success', now() - interval '91 days'),
    ('fx', '2026-12-01', 'github', 'success', now() - interval '89 days')$$,
  '後端可以寫入執行紀錄');
select is((select count(*)::int from public.job_runs), 2, '後端可以讀取執行紀錄');
select throws_ok($$insert into public.job_runs (job, slot_date, source) values ('x', '2026-01-01', 'github')$$,
  '23514', null, '不認得的工作名稱被拒');
reset role;

-- 未登入與登入者都讀寫不到
set local role anon;
select throws_ok('select * from public.job_runs', '42501', null, '未登入不能讀執行紀錄');
select throws_ok($$insert into public.job_runs (job, slot_date, source) values ('fx', '2026-01-01', 'github')$$,
  '42501', null, '未登入不能寫執行紀錄');
select throws_ok('select private.delete_old_job_runs()', '42501', null, '未登入不能執行清理');
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
select throws_ok('select * from public.job_runs', '42501', null, '登入者不能讀執行紀錄');
select throws_ok($$delete from public.job_runs$$, '42501', null, '登入者不能刪執行紀錄');
select throws_ok($$select private.call_scheduler('fx')$$, '42501', null, '登入者不能觸發排程');
select throws_ok($$select private.call_daily_check()$$, '42501', null, '登入者不能觸發每日檢查');
reset role;

-- 清理只刪 90 天以前的
select is(private.delete_old_job_runs(), 1, '清理刪掉一筆 90 天以前的紀錄');
select is((select count(*)::int from public.job_runs), 1, '90 天內的紀錄保留');
select is((select slot_date from public.job_runs), '2026-12-01'::date, '保留的是較新的那筆');

select * from finish();
rollback;

-- 新資料表不會自動授權（和正式專案一樣），漏寫 grant 時其他權限測試才會失敗
begin;
create extension if not exists pgtap with schema extensions;
select plan(3);

create table public.zz_default_privileges_check (id int);

select ok(not has_table_privilege('anon', 'public.zz_default_privileges_check', 'SELECT'), '新資料表：未登入者沒有讀取權限');
select ok(not has_table_privilege('authenticated', 'public.zz_default_privileges_check', 'SELECT, INSERT, UPDATE, DELETE'), '新資料表：登入者沒有讀寫權限');
select ok(not has_table_privilege('service_role', 'public.zz_default_privileges_check', 'SELECT, INSERT, UPDATE, DELETE'), '新資料表：後端沒有讀寫權限');

select * from finish();
rollback;

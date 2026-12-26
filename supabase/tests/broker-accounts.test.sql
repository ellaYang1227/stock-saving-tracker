-- 券商帳戶：欄位限制、名稱不重複、台股與美股各自的預設帳戶
begin;
create extension if not exists pgtap with schema extensions;
select plan(83);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.com');
insert into public.securities (market, symbol, name, currency) values ('TW', 'TEST', '測試', 'TWD');

-- 新增美股帳戶：台股欄位有預設值，要明確寫 null
create function pg_temp.insert_us(name text, fee_rate numeric default 0.25, min_fee numeric default 15,
  settlement text default 'TWD', spread numeric default 0.03, account_type text default 'sub_brokerage',
  is_default boolean default false, created_at timestamptz default now())
returns void language sql as $$
  insert into public.broker_accounts (
    market, name, is_default, created_at, us_account_type, us_fee_rate, us_min_fee, settlement_currency, fx_spread,
    lot_discount, odd_lot_discount, lot_min_fee, odd_lot_min_fee, recurring_fee, dividend_remittance_fee, rebate_method
  ) values ('US', name, is_default, created_at, account_type, fee_rate, min_fee, settlement, spread, null, null, null, null, null, null, null)
$$;

-- 目前登入者在一個市場的預設帳戶；清單依新增順序，同一個 transaction 的 now() 相同，所以測試自己給 created_at
create function pg_temp.default_names(in_market text) returns text language sql as $$
  select coalesce(string_agg(name, ',' order by created_at), '') from public.broker_accounts where is_default and market = in_market
$$;

-- 執行一句沒有改到任何一列的寫入，回傳多拿了幾個排隊鎖；有拿到代表排隊在鎖住任何一列之前。
-- 鎖到 transaction 結束才放開，所以每次換一個使用者
create function pg_temp.queue_locks_taken(user_id text, statement text) returns bigint language plpgsql as $$
declare
  locks_before bigint;
begin
  perform set_config('request.jwt.claims', case when user_id is null then '' else json_build_object('sub', user_id)::text end, true);
  select count(*) into locks_before from pg_locks where locktype = 'advisory' and pid = pg_backend_pid();
  execute statement;
  return (select count(*) from pg_locks where locktype = 'advisory' and pid = pg_backend_pid()) - locks_before;
end
$$;
grant execute on all functions in schema pg_temp to authenticated;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;

-- 預設帳戶
insert into public.broker_accounts (name, created_at) values ('甲', '2026-01-01');
select is(pg_temp.default_names('TW'), '甲', '第一個台股帳戶自動成為預設');
insert into public.broker_accounts (name, created_at) values ('乙', '2026-01-02');
select is(pg_temp.default_names('TW'), '甲', '第二個台股帳戶不會自動成為預設');
select lives_ok($$select pg_temp.insert_us('美股一', created_at => '2026-01-01')$$, '可以新增美股帳戶');
select is(pg_temp.default_names('US'), '美股一', '已有台股預設時，第一個美股帳戶也自動成為預設');
select pg_temp.insert_us('美股二', created_at => '2026-01-02');
select is(pg_temp.default_names('US'), '美股一', '第二個美股帳戶不會自動成為預設');
select is(pg_temp.default_names('TW'), '甲', '新增美股帳戶，台股的預設不變');

insert into public.broker_accounts (name, created_at, is_default) values ('丙', '2026-01-03', true);
select is(pg_temp.default_names('TW'), '丙', '新增台股時設為預設，原本的自動取消');
select is(pg_temp.default_names('US'), '美股一', '新增台股預設，美股的預設不變');
select pg_temp.insert_us('美股三', created_at => '2026-01-03', is_default => true);
select is(pg_temp.default_names('US'), '美股三', '新增美股時設為預設，原本的自動取消');
select is(pg_temp.default_names('TW'), '丙', '新增美股預設，台股的預設不變');
update public.broker_accounts set is_default = true where name = '乙';
select is(pg_temp.default_names('TW'), '乙', '編輯台股時設為預設，原本的自動取消');
select is(pg_temp.default_names('US'), '美股三', '更換台股預設，美股的預設不變');
update public.broker_accounts set is_default = true where name = '美股二';
select is(pg_temp.default_names('US'), '美股二', '編輯美股時設為預設，原本的自動取消');
select is(pg_temp.default_names('TW'), '乙', '更換美股預設，台股的預設不變');
update public.broker_accounts set is_default = false where name in ('乙', '美股二');
select is(pg_temp.default_names('TW'), '乙', '目前的台股預設帳戶不能直接關掉');
select is(pg_temp.default_names('US'), '美股二', '目前的美股預設帳戶不能直接關掉');

delete from public.broker_accounts where name in ('丙', '美股三');
select is(pg_temp.default_names('TW'), '乙', '刪除不是預設的台股帳戶，預設不變');
select is(pg_temp.default_names('US'), '美股二', '刪除不是預設的美股帳戶，預設不變');
-- 先補一個較晚新增的，確認接手的是最早新增的那一個
insert into public.broker_accounts (name, created_at) values ('丁', '2026-01-04');
select pg_temp.insert_us('美股四', created_at => '2026-01-04');
delete from public.broker_accounts where name = '乙';
select is(pg_temp.default_names('TW'), '甲', '刪除台股預設帳戶後，由最早新增的台股帳戶接手');
select is(pg_temp.default_names('US'), '美股二', '刪除台股預設帳戶，美股的預設不變');
delete from public.broker_accounts where name = '美股二';
select is(pg_temp.default_names('US'), '美股一', '刪除美股預設帳戶後，由最早新增的美股帳戶接手');
select is(pg_temp.default_names('TW'), '甲', '刪除美股預設帳戶，台股的預設不變');
delete from public.broker_accounts where name in ('甲', '丁');
select is(pg_temp.default_names('TW'), '', '刪掉所有台股帳戶後，美股帳戶不會變成台股的預設');
select is(pg_temp.default_names('US'), '美股一', '刪掉所有台股帳戶，美股的預設不變');

insert into public.broker_accounts (name, created_at) values ('甲', '2026-01-01'), ('乙', '2026-01-02');
select is(pg_temp.default_names('TW'), '甲', '一次新增兩個台股帳戶，只有第一個成為預設');
select throws_ok($$insert into public.broker_accounts (name, is_default) values ('甲', true)$$,
  '23505', null, '新增失敗');
select is(pg_temp.default_names('TW'), '甲', '新增失敗時，原本的預設不變');

-- 名稱
select throws_ok($$insert into public.broker_accounts (name) values ('甲')$$, '23505',
  'duplicate key value violates unique constraint "broker_accounts_user_id_name_key"', '同一個人的名稱不能重複');
select throws_ok($$select pg_temp.insert_us('甲')$$, '23505', null, '美股和台股的名稱也不能相同');
select throws_ok($$update public.broker_accounts set name = '甲' where name = '乙'$$, '23505', null, '編輯時名稱也不能重複');
select throws_ok(format('insert into public.broker_accounts (name) values (%L)', name), '23514', null,
  '名稱不能有前後空白：' || label)
from (values (' 甲', '半形空白'), (U&'\7532\3000', '全形空白'), (E'甲\t', 'Tab'), (U&'\00A0\7532', '不換行空白')) as t (name, label);
select throws_ok($$insert into public.broker_accounts (name) values ('')$$, '23514', null, '名稱不能空白');
select throws_ok($$insert into public.broker_accounts (name) values (repeat('字', 21))$$, '23514', null, '名稱不能超過 20 字');
select lives_ok($$insert into public.broker_accounts (name) values (repeat('字', 20))$$, '名稱可以是 20 字');
select lives_ok($$insert into public.broker_accounts (name) values ('Firstrade'), ('FIRSTRADE')$$, '大小寫不同算不同名稱');

-- 台股欄位
select throws_ok(format('update public.broker_accounts set %I = %L where name = %L', field, value, '甲'), '23514',
  format('new row for relation "broker_accounts" violates check constraint "broker_accounts_%s_check"', field),
  format('%s 不能是 %s', field, value))
from (values
  ('lot_discount', '0'), ('lot_discount', '10.01'), ('lot_discount', '2.855'), ('lot_discount', 'NaN'),
  ('odd_lot_discount', '-1'), ('odd_lot_discount', '2.855'),
  ('lot_min_fee', '-1'), ('lot_min_fee', '1.5'), ('lot_min_fee', 'Infinity'),
  ('odd_lot_min_fee', '-1'), ('odd_lot_min_fee', '1.5'),
  ('recurring_fee', '-1'), ('recurring_fee', '1.5'),
  ('dividend_remittance_fee', '-1'), ('dividend_remittance_fee', '1.5'),
  ('rebate_method', 'other')) as t (field, value);
select lives_ok(
  $$update public.broker_accounts set lot_discount = 10, odd_lot_discount = 0.01, lot_min_fee = 0, odd_lot_min_fee = 0,
    recurring_fee = 0, dividend_remittance_fee = 0, rebate_method = 'monthly' where name = '甲'$$, '台股欄位的上下限可以存');

-- 美股欄位
select throws_ok(format('update public.broker_accounts set %I = %L where name = %L', field, value, '美股一'), '23514', null,
  format('%s 不能是 %s', field, value))
from (values
  ('us_fee_rate', '-0.01'), ('us_fee_rate', '0.255'), ('us_min_fee', '-1'), ('us_min_fee', '0.255'),
  ('fx_spread', '-0.01'), ('fx_spread', '0.255'), ('us_account_type', 'other'), ('settlement_currency', 'JPY')) as t (field, value);
select lives_ok($$select pg_temp.insert_us('零', 0, 0, 'TWD', 0, 'overseas')$$, '美股的費率、最低手續費、點差可以是 0');
select throws_ok($$select pg_temp.insert_us('外幣', settlement => 'USD', spread => 0.03)$$, '23514', null, '外幣交割不能有換匯點差');

-- 市場
select throws_ok($$insert into public.broker_accounts (name, lot_discount) values ('缺欄位', null)$$, '23514', null, '台股帳戶的欄位都要有值');
select throws_ok($$update public.broker_accounts set fx_spread = 0.03 where name = '甲'$$, '23514', null, '台股帳戶不能有美股欄位');
select throws_ok($$insert into public.broker_accounts (name, market) values ('缺欄位', 'US')$$, '23514', null, '美股帳戶不能有台股欄位');
select throws_ok($$update public.broker_accounts set market = 'US' where name = '甲'$$, '23514', '帳戶的市場不能修改', '市場不能修改');

-- 有紀錄的帳戶不能刪除
insert into public.transactions (account_id, security_id, side, trade_date, quantity, price)
  select a.id, s.id, 'buy', '2026-01-03', 1, 1 from public.broker_accounts a, public.securities s where a.name = '甲' and s.symbol = 'TEST';
select throws_ok($$delete from public.broker_accounts where name = '甲'$$, '23503', null, '有交易紀錄的帳戶不能刪除');
select is(pg_temp.default_names('TW'), '甲', '刪除失敗時，預設不變');

-- 不同使用者互不影響
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select lives_ok($$insert into public.broker_accounts (name) values ('甲')$$, '不同使用者可以用相同的名稱');
select is(pg_temp.default_names('TW'), '甲', 'B 的第一個台股帳戶是 B 的預設');

reset role;
select is(
  (select string_agg(user_id::text || market, ',' order by user_id, market) from public.broker_accounts
    where is_default and user_id in ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b')),
  '00000000-0000-0000-0000-00000000000aTW,00000000-0000-0000-0000-00000000000aUS,00000000-0000-0000-0000-00000000000bTW',
  'A 的台股、美股各有一個預設，B 只有台股');
select throws_ok(
  format($$alter table public.broker_accounts disable trigger user;
    update public.broker_accounts set is_default = true where user_id = '00000000-0000-0000-0000-00000000000a' and market = %L$$, market),
  '23505', null, '就算沒有 trigger，資料庫也擋下第二個預設：' || market)
from (values ('TW'), ('US')) as t (market);

-- 兩個裝置同時儲存：先排隊、再鎖列，才不會互相鎖住
select is(pg_temp.queue_locks_taken('00000000-0000-0000-0000-0000000000c1', 'insert into public.broker_accounts (name) select name from public.broker_accounts where false'),
  1::bigint, '新增前先排隊');
select is(pg_temp.queue_locks_taken('00000000-0000-0000-0000-0000000000c2', 'update public.broker_accounts set name = name where false'),
  1::bigint, '編輯前先排隊，還沒鎖住要改的帳戶');
select is(pg_temp.queue_locks_taken('00000000-0000-0000-0000-0000000000c3', 'delete from public.broker_accounts where false'),
  1::bigint, '刪除前先排隊，還沒鎖住要刪的帳戶');
select is(pg_temp.queue_locks_taken(null, 'update public.broker_accounts set name = name where false'),
  0::bigint, '沒有登入者的寫入不排隊');

-- 刪除使用者時連帶刪除帳戶。實際由 supabase_auth_admin 執行，它沒有這張表的權限，所以接手預設的函式要用建立者的權限；
-- 測試的角色不能切換成它，這裡只檢查設定，真的刪除由 e2e/localSupabase.ts 清除測試使用者時驗證
select is_definer('private', 'replace_deleted_default_broker_account', '接手預設的函式用建立者的權限執行');
select ok(not has_function_privilege('authenticated', 'private.replace_deleted_default_broker_account()', 'execute'), '登入者不能直接呼叫這個函式');
delete from auth.users where id = '00000000-0000-0000-0000-00000000000b';
select is((select count(*)::int from public.broker_accounts where user_id = '00000000-0000-0000-0000-00000000000b'), 0,
  '刪除使用者時帳戶一併刪除');

select * from finish();
rollback;

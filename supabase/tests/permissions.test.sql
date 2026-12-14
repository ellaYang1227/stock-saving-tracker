begin;
create extension if not exists pgtap with schema extensions;
select plan(39);

-- 測試資料：使用者 A、B 各有一個帳戶、一筆交易、一筆股利
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.com');

insert into public.securities (market, symbol, name, currency) values ('TW', 'TEST', '測試', 'TWD');
insert into public.prices (security_id, price_date, close)
  select id, '2026-01-02', 100 from public.securities where symbol = 'TEST';
insert into public.exchange_rates values ('USD', 'TWD', '2026-01-02', 32);

insert into public.broker_accounts (id, user_id, name) values
  ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 'A 帳戶'),
  ('10000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b', 'B 帳戶');

insert into public.transactions (user_id, account_id, security_id, side, trade_date, quantity, price)
  select a.user_id, a.id, s.id, t.side, '2026-01-02', t.quantity, 100
  from public.broker_accounts a, public.securities s, (values ('buy', 1000), ('sell', 400)) as t (side, quantity)
  where s.symbol = 'TEST';

insert into public.dividends (user_id, account_id, security_id, pay_date, amount, status)
  select a.user_id, a.id, s.id, '2026-02-02', 500, 'received'
  from public.broker_accounts a, public.securities s where s.symbol = 'TEST';

-- 每張表都啟用 RLS
select ok(relrowsecurity, relname || ' 啟用 RLS') from pg_class
  where relnamespace = 'public'::regnamespace
    and relname in ('securities', 'prices', 'exchange_rates', 'broker_accounts', 'transactions', 'dividends')
  order by relname;

-- 未登入：全部讀不到
set local role anon;
select throws_ok('select * from public.' || t, '42501', null, '未登入不能讀 ' || t)
  from unnest(array['securities', 'prices', 'exchange_rates', 'broker_accounts', 'transactions', 'dividends', 'holdings']) t;
select throws_ok($$insert into public.broker_accounts (name) values ('x')$$, '42501', null, '未登入不能新增帳戶');

-- 以 A 登入
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;

select is((select count(*)::int from public.broker_accounts), 1, 'A 只看到自己的帳戶');
select is((select count(*)::int from public.transactions), 2, 'A 只看到自己的交易');
select is((select count(*)::int from public.dividends), 1, 'A 只看到自己的股利');
select is((select count(*)::int from public.holdings), 1, 'A 只看到自己的持股');
select is((select quantity from public.holdings), 600::numeric, '持股等於買進減賣出');

select lives_ok($$insert into public.broker_accounts (name) values ('A 第二個帳戶')$$, 'A 可以新增帳戶');
select is((select count(*)::int from public.broker_accounts), 2, '新增的帳戶屬於 A');
select lives_ok($$update public.broker_accounts set name = '改名' where name = 'A 第二個帳戶'$$, 'A 可以修改自己的帳戶');
select lives_ok($$delete from public.broker_accounts where name = '改名'$$, 'A 可以刪除自己的帳戶');
select is((select count(*)::int from public.broker_accounts), 1, '刪除後只剩原本的帳戶');

select throws_ok(
  $$insert into public.broker_accounts (user_id, name) values ('00000000-0000-0000-0000-00000000000b', 'x')$$,
  '42501', null, 'A 不能替 B 新增帳戶');
select throws_ok(
  $$update public.broker_accounts set user_id = '00000000-0000-0000-0000-00000000000b'$$,
  '42501', null, 'A 不能把帳戶轉給 B');
select throws_ok(
  $$insert into public.transactions (account_id, security_id, side, trade_date, quantity, price)
    select '10000000-0000-0000-0000-00000000000b', id, 'buy', '2026-01-03', 1, 1 from public.securities where symbol = 'TEST'$$,
  '23503', null, 'A 不能把交易記到 B 的帳戶');
select throws_ok(
  $$insert into public.dividends (account_id, security_id, pay_date, amount, status)
    select '10000000-0000-0000-0000-00000000000b', id, '2026-01-03', 1, 'received' from public.securities where symbol = 'TEST'$$,
  '23503', null, 'A 不能把股利記到 B 的帳戶');

-- 對 B 的資料修改、刪除都不會生效
update public.broker_accounts set name = '被改了' where id = '10000000-0000-0000-0000-00000000000b';
delete from public.dividends where user_id = '00000000-0000-0000-0000-00000000000b';
delete from public.transactions where user_id = '00000000-0000-0000-0000-00000000000b';

select is((select count(*)::int from public.securities where symbol = 'TEST'), 1, '登入者可以讀標的');
select is((select count(*)::int from public.prices where close = 100), 1, '登入者可以讀股價');
select is((select count(*)::int from public.exchange_rates where rate = 32), 1, '登入者可以讀匯率');
select throws_ok($$insert into public.securities (market, symbol, name, currency) values ('TW', 'X', 'x', 'TWD')$$,
  '42501', null, '登入者不能寫標的');
select throws_ok($$update public.prices set close = 1$$, '42501', null, '登入者不能寫股價');
select throws_ok($$delete from public.exchange_rates$$, '42501', null, '登入者不能寫匯率');

-- 確認 B 的資料沒有變動
reset role;
select is((select name from public.broker_accounts where id = '10000000-0000-0000-0000-00000000000b'), 'B 帳戶', 'B 的帳戶沒有被改');
select is((select count(*)::int from public.transactions where user_id = '00000000-0000-0000-0000-00000000000b'), 2, 'B 的交易沒有被刪');
select is((select count(*)::int from public.dividends where user_id = '00000000-0000-0000-0000-00000000000b'), 1, 'B 的股利沒有被刪');

-- 刪除使用者時，資料一併刪除
delete from auth.users where id = '00000000-0000-0000-0000-00000000000b';
select is(
  (select count(*)::int from public.broker_accounts where user_id = '00000000-0000-0000-0000-00000000000b')
  + (select count(*)::int from public.transactions where user_id = '00000000-0000-0000-0000-00000000000b')
  + (select count(*)::int from public.dividends where user_id = '00000000-0000-0000-0000-00000000000b'),
  0, '刪除使用者後沒有殘留資料');
select is((select count(*)::int from public.transactions), 2, 'A 的交易不受影響');

select * from finish();
rollback;

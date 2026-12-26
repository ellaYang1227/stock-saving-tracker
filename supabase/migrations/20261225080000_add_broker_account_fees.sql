-- 券商帳戶：市場、手續費規則、台股與美股各自的預設帳戶
-- 規格：https://github.com/ellaYang1227/stock-saving-tracker/issues/67〈規則或規格〉
-- 每條限制都有名稱，前端用名稱把錯誤對到欄位（src/features/accounts/schema.ts），改名時兩邊要一起改

-- 台股欄位的預設值和新增頁相同，既有的帳戶都補成台股；美股帳戶的台股欄位要明確寫 null
alter table public.broker_accounts
  add column market text not null default 'TW',
  add column is_default boolean not null default false,
  -- 台股：折扣單位是折（6 = 六折），費用單位是元
  add column lot_discount numeric default 6,
  add column odd_lot_discount numeric default 6,
  add column lot_min_fee numeric default 20,
  add column odd_lot_min_fee numeric default 1,
  add column recurring_fee numeric default 1,
  add column dividend_remittance_fee numeric default 10,
  add column rebate_method text default 'instant',
  -- 美股：費率單位是 %，最低手續費是美元，換匯點差是每 1 美元加幾元台幣
  add column us_account_type text,
  add column us_fee_rate numeric,
  add column us_min_fee numeric,
  add column settlement_currency text,
  add column fx_spread numeric;

-- 既有的名稱先整理成符合新規則：去前後空白、最多 20 字、同一個人不重複（第二個起加「（2）」）
do $$
declare
  -- 和 JavaScript 的 trim() 相同的空白字元，下面的 broker_accounts_name_trimmed_check 也用這一組
  spaces constant text := U&' \0009\000A\000B\000C\000D\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF';
  account record;
  base_name text;
  new_name text;
  suffix text;
  copy_number integer;
begin
  for account in select id, user_id, name from public.broker_accounts order by created_at, id loop
    base_name := btrim(left(btrim(account.name, spaces), 20), spaces);
    if base_name = '' then base_name := '未命名帳戶'; end if;
    new_name := base_name;
    copy_number := 1;
    -- 和其他帳戶（含還沒整理到的）都不同才用
    while exists (
      select 1 from public.broker_accounts other
      where other.user_id = account.user_id and other.id <> account.id and other.name = new_name
        -- 名稱本來就符合規則的，由先新增的留著原名
        and (new_name <> account.name or (other.created_at, other.id) < (
          select created_at, id from public.broker_accounts where id = account.id))
    ) loop
      copy_number := copy_number + 1;
      suffix := '（' || copy_number || '）';
      new_name := left(base_name, 20 - char_length(suffix)) || suffix;
    end loop;
    if new_name <> account.name then
      update public.broker_accounts set name = new_name where id = account.id;
    end if;
  end loop;
end
$$;

-- 既有的帳戶都是台股：每個人最早新增的當預設
update public.broker_accounts set is_default = true
where id in (select distinct on (user_id) id from public.broker_accounts order by user_id, created_at, id);

alter table public.broker_accounts
  drop constraint broker_accounts_name_check,
  add constraint broker_accounts_name_required_check check (name <> ''),
  add constraint broker_accounts_name_length_check check (char_length(name) <= 20),
  -- 存進來的一定沒有前後空白，下面的 unique 才等於「去掉前後空白後不重複」；大小寫不同算不同名稱
  add constraint broker_accounts_name_trimmed_check check (
    name = btrim(name, U&' \0009\000A\000B\000C\000D\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF')
  ),
  add constraint broker_accounts_user_id_name_key unique (user_id, name),

  add constraint broker_accounts_market_check check (market in ('TW', 'US')),
  -- 自己市場的欄位都要有值，另一個市場的都是 null
  add constraint broker_accounts_market_fields_check check (
    case market
      when 'TW' then
        num_nulls(lot_discount, odd_lot_discount, lot_min_fee, odd_lot_min_fee, recurring_fee, dividend_remittance_fee, rebate_method) = 0
        and num_nonnulls(us_account_type, us_fee_rate, us_min_fee, settlement_currency, fx_spread) = 0
      else
        num_nonnulls(lot_discount, odd_lot_discount, lot_min_fee, odd_lot_min_fee, recurring_fee, dividend_remittance_fee, rebate_method) = 0
        and num_nulls(us_account_type, us_fee_rate, us_min_fee, settlement_currency, fx_spread) = 0
    end
  ),

  -- 「< 'Infinity'」同時擋掉 numeric 可以存的 NaN 與無限大
  add constraint broker_accounts_lot_discount_check
    check (lot_discount > 0 and lot_discount <= 10 and lot_discount = round(lot_discount, 2)),
  add constraint broker_accounts_odd_lot_discount_check
    check (odd_lot_discount > 0 and odd_lot_discount <= 10 and odd_lot_discount = round(odd_lot_discount, 2)),
  add constraint broker_accounts_lot_min_fee_check
    check (lot_min_fee >= 0 and lot_min_fee < 'Infinity' and lot_min_fee = trunc(lot_min_fee)),
  add constraint broker_accounts_odd_lot_min_fee_check
    check (odd_lot_min_fee >= 0 and odd_lot_min_fee < 'Infinity' and odd_lot_min_fee = trunc(odd_lot_min_fee)),
  add constraint broker_accounts_recurring_fee_check
    check (recurring_fee >= 0 and recurring_fee < 'Infinity' and recurring_fee = trunc(recurring_fee)),
  add constraint broker_accounts_dividend_remittance_fee_check
    check (dividend_remittance_fee >= 0 and dividend_remittance_fee < 'Infinity' and dividend_remittance_fee = trunc(dividend_remittance_fee)),
  add constraint broker_accounts_rebate_method_check check (rebate_method in ('instant', 'monthly')),

  add constraint broker_accounts_us_account_type_check check (us_account_type in ('sub_brokerage', 'overseas')),
  add constraint broker_accounts_us_fee_rate_check
    check (us_fee_rate >= 0 and us_fee_rate < 'Infinity' and us_fee_rate = round(us_fee_rate, 2)),
  add constraint broker_accounts_us_min_fee_check
    check (us_min_fee >= 0 and us_min_fee < 'Infinity' and us_min_fee = round(us_min_fee, 2)),
  add constraint broker_accounts_settlement_currency_check check (settlement_currency in ('TWD', 'USD')),
  -- 外幣交割不換匯，點差固定是 0
  add constraint broker_accounts_fx_spread_check
    check (fx_spread >= 0 and fx_spread < 'Infinity' and fx_spread = round(fx_spread, 2) and (settlement_currency = 'TWD' or fx_spread = 0));

-- 每人每個市場最多一個預設；不管從哪裡寫入都擋得住
create unique index broker_accounts_one_default_idx on public.broker_accounts (user_id, market) where is_default;

-- 預設帳戶的規則依「使用者＋市場」處理，台股、美股互不影響（上面規格的〈已確認〉Q22）。
-- 放在 trigger，和新增、編輯、刪除在同一次操作完成，同一個市場不會停在「沒有預設」或「兩個預設」。

-- 同一個人同時從兩個裝置儲存或刪除時排隊，後到的才看得到前一個的結果。
-- 要在 statement 層級、鎖住任何一列之前就排隊：row 層級的 trigger 執行時那一列已經鎖住，再排隊會和前一個互等（40P01）。
-- 登入者受 RLS 限制只改得到自己的帳戶，用 auth.uid() 就夠；沒有登入者的寫入（service_role、刪除使用者）不排隊，
-- 由上面的 unique index 保證每個市場最多一個預設
create function private.queue_broker_account_writes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is not null then
    perform pg_advisory_xact_lock(hashtextextended('broker_accounts:' || auth.uid(), 0));
  end if;
  return null;
end
$$;

-- 用呼叫者的權限執行，一樣受 RLS 限制，只改得到自己的帳戶；
-- pg_trigger_depth() > 1 代表是下面這兩個函式自己改的，不再處理
create function private.sync_default_broker_account()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.market <> old.market then
    raise exception '帳戶的市場不能修改' using errcode = 'check_violation';
  end if;
  if pg_trigger_depth() > 1 then
    return new;
  end if;
  if new.is_default then
    update public.broker_accounts set is_default = false
    where user_id = new.user_id and market = new.market and id <> new.id and is_default;
  else
    -- 這個市場的第一個帳戶自動成為預設；目前的預設也不能直接關掉，只能改設另一個
    new.is_default := not exists (
      select 1 from public.broker_accounts
      where user_id = new.user_id and market = new.market and id <> new.id and is_default
    );
  end if;
  return new;
end
$$;

-- security definer：刪除使用者時會連帶刪除帳戶，那時的角色是 supabase_auth_admin，沒有這張表的權限；
-- 只處理被刪除的那一列的 user_id 與市場，不接受其他輸入，也不開放直接呼叫
create function private.replace_deleted_default_broker_account()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not old.is_default then
    return null;
  end if;
  -- 由同市場最早新增的接手
  update public.broker_accounts set is_default = true
  where id = (
    select id from public.broker_accounts
    where user_id = old.user_id and market = old.market
    order by created_at, id
    limit 1
  )
  and not exists (
    select 1 from public.broker_accounts
    where user_id = old.user_id and market = old.market and is_default
  );
  return null;
end
$$;

revoke all on function
  private.queue_broker_account_writes(),
  private.sync_default_broker_account(),
  private.replace_deleted_default_broker_account()
from public, anon, authenticated;

create trigger queue_broker_account_writes
  before insert or update or delete on public.broker_accounts
  for each statement execute function private.queue_broker_account_writes();

create trigger sync_default_broker_account
  before insert or update on public.broker_accounts
  for each row execute function private.sync_default_broker_account();

create trigger replace_deleted_default_broker_account
  after delete on public.broker_accounts
  for each row execute function private.replace_deleted_default_broker_account();

-- 權限不變，照專案慣例明確寫出來：登入者只能讀寫自己的帳戶（RLS 與 policy 在 20261214120000 建立，新欄位一併適用）
revoke all on public.broker_accounts from anon, authenticated;
grant select, insert, update, delete on public.broker_accounts to authenticated, service_role;

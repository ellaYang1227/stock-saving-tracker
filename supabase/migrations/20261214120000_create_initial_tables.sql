-- 標的與行情：所有登入者共用，只有後端可以寫入

create table public.securities (
  id bigint generated always as identity primary key,
  market text not null check (market in ('TW', 'US')),
  symbol text not null check (symbol <> ''),
  name text not null,
  currency text not null check (currency in ('TWD', 'USD')),
  unique (market, symbol)
);

create table public.prices (
  security_id bigint not null references public.securities (id),
  price_date date not null,
  close numeric(20, 6) not null check (close > 0),
  primary key (security_id, price_date)
);

-- 1 單位 base_currency 可換多少 quote_currency
create table public.exchange_rates (
  base_currency text not null,
  quote_currency text not null,
  rate_date date not null,
  rate numeric(20, 8) not null check (rate > 0),
  primary key (base_currency, quote_currency, rate_date)
);

-- 使用者資料：只有本人可以讀寫

create table public.broker_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 50),
  created_at timestamptz not null default now(),
  -- 給下方的複合外鍵使用
  unique (id, user_id)
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  account_id uuid not null,
  security_id bigint not null references public.securities (id),
  side text not null check (side in ('buy', 'sell')),
  trade_date date not null,
  quantity numeric(20, 6) not null check (quantity > 0),
  price numeric(20, 6) not null check (price >= 0),
  fee numeric(20, 6) not null default 0 check (fee >= 0),
  tax numeric(20, 6) not null default 0 check (tax >= 0),
  created_at timestamptz not null default now(),
  -- 帶上 user_id，才不能把交易記到別人的帳戶
  foreign key (account_id, user_id) references public.broker_accounts (id, user_id)
);

create table public.dividends (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  account_id uuid not null,
  security_id bigint not null references public.securities (id),
  pay_date date not null,
  amount numeric(20, 6) not null check (amount >= 0),
  status text not null check (status in ('estimated', 'received')),
  created_at timestamptz not null default now(),
  foreign key (account_id, user_id) references public.broker_accounts (id, user_id)
);

create index on public.broker_accounts (user_id);
create index on public.transactions (user_id, trade_date);
create index on public.transactions (account_id, user_id);
create index on public.transactions (security_id);
create index on public.dividends (user_id, pay_date);
create index on public.dividends (account_id, user_id);
create index on public.dividends (security_id);

-- 持股由交易紀錄計算；security_invoker 讓查詢套用查詢者的 RLS
create view public.holdings with (security_invoker = true) as
select
  user_id,
  account_id,
  security_id,
  sum(case side when 'buy' then quantity else -quantity end) as quantity
from public.transactions
group by user_id, account_id, security_id
having sum(case side when 'buy' then quantity else -quantity end) <> 0;

-- 先收回預設權限，再逐一授權，不受專案「Automatically expose new tables」設定影響

revoke all on
  public.securities, public.prices, public.exchange_rates,
  public.broker_accounts, public.transactions, public.dividends,
  public.holdings
from anon, authenticated;

grant select on public.securities, public.prices, public.exchange_rates, public.holdings to authenticated;
grant select, insert, update, delete on public.broker_accounts, public.transactions, public.dividends to authenticated;
grant select, insert, update, delete on
  public.securities, public.prices, public.exchange_rates,
  public.broker_accounts, public.transactions, public.dividends
to service_role;
grant select on public.holdings to service_role;

alter table public.securities enable row level security;
alter table public.prices enable row level security;
alter table public.exchange_rates enable row level security;
alter table public.broker_accounts enable row level security;
alter table public.transactions enable row level security;
alter table public.dividends enable row level security;

create policy "登入者可以讀取標的" on public.securities for select to authenticated using (true);
create policy "登入者可以讀取股價" on public.prices for select to authenticated using (true);
create policy "登入者可以讀取匯率" on public.exchange_rates for select to authenticated using (true);

create policy "只能讀寫自己的券商帳戶" on public.broker_accounts for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "只能讀寫自己的交易" on public.transactions for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "只能讀寫自己的股利" on public.dividends for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

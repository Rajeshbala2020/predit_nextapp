create table if not exists predictions (
  id bigserial primary key,
  symbol text not null,
  prediction text not null check (prediction in ('UP', 'DOWN')),
  confidence double precision not null,
  created_at timestamptz not null default now()
);

create table if not exists watchlist (
  id bigserial primary key,
  user_id text not null,
  symbol text not null,
  created_at timestamptz not null default now()
);

create table if not exists notifications (
  id bigserial primary key,
  user_id text not null,
  symbol text not null,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

alter publication supabase_realtime add table predictions;

-- Demo-only permissive policies. Tighten these in production.
alter table predictions enable row level security;
alter table watchlist enable row level security;
alter table notifications enable row level security;

create policy "public select predictions" on predictions for select using (true);
create policy "public insert predictions" on predictions for insert with check (true);

create policy "public select notifications" on notifications for select using (true);
create policy "public insert notifications" on notifications for insert with check (true);
create policy "public update notifications" on notifications for update using (true);

create policy "public select watchlist" on watchlist for select using (true);
create policy "public insert watchlist" on watchlist for insert with check (true);
create policy "public delete watchlist" on watchlist for delete using (true);

create table if not exists actual_outcomes (
  id bigserial primary key,
  prediction_id bigint not null references predictions(id) on delete cascade,
  symbol text not null,
  horizon_days integer not null,
  entry_price double precision not null,
  realized_price double precision not null,
  expected_direction text not null check (expected_direction in ('UP', 'DOWN')),
  actual_direction text not null check (actual_direction in ('UP', 'DOWN')),
  is_hit boolean not null,
  realized_return_pct double precision not null,
  evaluated_at timestamptz not null default now(),
  unique (prediction_id, horizon_days)
);

create table if not exists model_metrics (
  horizon_days integer primary key,
  total_predictions integer not null default 0,
  hit_rate double precision not null default 0,
  avg_return double precision not null default 0,
  updated_at timestamptz not null default now()
);

alter table actual_outcomes enable row level security;
alter table model_metrics enable row level security;

create policy "public select actual_outcomes" on actual_outcomes for select using (true);
create policy "public insert actual_outcomes" on actual_outcomes for insert with check (true);
create policy "public update actual_outcomes" on actual_outcomes for update using (true);

create policy "public select model_metrics" on model_metrics for select using (true);
create policy "public insert model_metrics" on model_metrics for insert with check (true);
create policy "public update model_metrics" on model_metrics for update using (true);

-- Master list for Indian equities (NSE/BSE). Rows can be seeded or auto-inserted when resolved via Yahoo.
create table if not exists indian_stocks (
  id bigserial primary key,
  exchange text not null check (exchange in ('NSE', 'BSE')),
  symbol text not null,
  company_name text not null,
  series text,
  date_of_listing text,
  paid_up_value numeric,
  market_lot integer,
  isin_number text,
  face_value numeric,
  yf_symbol text not null,
  unique (exchange, symbol)
);

alter table indian_stocks enable row level security;

create policy "public select indian_stocks" on indian_stocks for select using (true);
create policy "public insert indian_stocks" on indian_stocks for insert with check (true);
create policy "public update indian_stocks" on indian_stocks for update using (true);

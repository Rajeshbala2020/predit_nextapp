-- Run in Supabase SQL editor after enabling Auth. Tightens watchlist + notifications to the signed-in user.
-- Fan-out inserts from the Next.js predict API use SUPABASE_SERVICE_ROLE_KEY and bypass RLS.

-- Optional: prevent duplicate rows per user/symbol (enables upsert later if you want).
create unique index if not exists watchlist_user_id_symbol_key on watchlist (user_id, symbol);

-- Drop demo-wide policies (names must match supabase-schema.sql).
drop policy if exists "public select watchlist" on watchlist;
drop policy if exists "public insert watchlist" on watchlist;
drop policy if exists "public delete watchlist" on watchlist;

drop policy if exists "public select notifications" on notifications;
drop policy if exists "public insert notifications" on notifications;
drop policy if exists "public update notifications" on notifications;

-- Watchlist: each row belongs to auth user (user_id stores auth.users.id as text).
create policy "watchlist select own" on watchlist for select using (auth.uid()::text = user_id);
create policy "watchlist insert own" on watchlist for insert with check (auth.uid()::text = user_id);
create policy "watchlist delete own" on watchlist for delete using (auth.uid()::text = user_id);

-- Notifications: users read/update only their rows; inserts are done with service role from the server.
create policy "notifications select own" on notifications for select using (auth.uid()::text = user_id);
create policy "notifications update own" on notifications for update using (auth.uid()::text = user_id);

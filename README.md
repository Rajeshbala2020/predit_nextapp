# Stock Prediction Dashboard (Next.js 15)

Production-ready dashboard built with Next.js App Router, Supabase, React Query, and Zustand.

It integrates with the ML service at `http://localhost:8000` and provides:

- prediction dashboard
- realtime updates from Supabase
- notifications bell with unread count
- stock detail pages

## Tech Stack

- Next.js 15 (App Router) + TypeScript
- Tailwind CSS
- Zustand
- TanStack React Query
- Supabase (DB + Realtime)

## Project Structure

```text
app/
  page.tsx
  stock/[symbol]/page.tsx
  api/
    predict/route.ts
    news/route.ts
    stock/route.ts
    notifications/route.ts
components/
  SearchBar.tsx
  PredictionCard.tsx
  NewsList.tsx
  StockChart.tsx
  NotificationBell.tsx
  Providers.tsx
lib/
  supabase.ts
  api.ts
  types.ts
store/
  useStockStore.ts
supabase-schema.sql
```

## Setup

1. Install dependencies:

```bash
npm install
```

2. Copy environment template:

```bash
cp .env.example .env.local
```

3. Fill `.env.local`:

```bash
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
ML_SERVICE_URL=http://localhost:8000
```

4. Run the app:

```bash
npm run dev
```

## Supabase Setup

1. Open Supabase SQL editor.
2. Run `supabase-schema.sql`.
3. Ensure Realtime is enabled for `predictions`.
4. Keep development policies as-is or replace with secure RLS policies for production.

## Realtime Flow

The dashboard subscribes to `predictions` inserts using Supabase realtime:

- when a new row is inserted, UI invalidates prediction queries
- latest prediction card and chart update automatically
- toast popup appears for new prediction events

## Notification System

- Bell icon shows unread badge count
- Dropdown lists notifications
- Clicking a notification marks it as read (optimistic UI + server patch)

## API Flow

`UI → /api/predict → ML Service (/predict-and-store) → Supabase predictions insert → Supabase realtime event → UI refresh`

## Endpoints

- `POST /api/predict` - triggers ML prediction and stores result in Supabase
- `GET /api/stock?symbol=AAPL&limit=30` - list prediction records
- `GET /api/notifications?userId=user_1&unreadOnly=false` - list notifications
- `PATCH /api/notifications?id=123` - mark notification as read
- `GET /api/news?symbol=AAPL` - fetch dashboard news cards

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const HORIZONS = [3, 7, 14, 30, 90];

type PredictionRow = {
  id: number;
  symbol: string;
  prediction: "UP" | "DOWN";
  created_at: string;
};

type OutcomeInsert = {
  prediction_id: number;
  symbol: string;
  horizon_days: number;
  entry_price: number;
  realized_price: number;
  expected_direction: "UP" | "DOWN";
  actual_direction: "UP" | "DOWN";
  is_hit: boolean;
  realized_return_pct: number;
  evaluated_at: string;
};

export async function GET(req: NextRequest) {
  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.json({ error: "Missing Supabase env variables" }, { status: 500 });
  }
  const supabase = createClient(supabaseUrl, supabaseKey);
  const refresh = req.nextUrl.searchParams.get("refresh") === "true";
  if (refresh) {
    await refreshOutcomes();
    await refreshMetrics();
  }

  const { data: metrics, error: mErr } = await supabase
    .from("model_metrics")
    .select("horizon_days, total_predictions, hit_rate, avg_return, updated_at")
    .order("horizon_days", { ascending: true });
  if (mErr) return NextResponse.json({ error: mErr.message }, { status: 500 });

  const { count } = await supabase.from("actual_outcomes").select("*", { count: "exact", head: true });
  return NextResponse.json({
    metrics: (metrics ?? []).map((m) => ({
      horizonDays: m.horizon_days,
      total: m.total_predictions,
      hitRate: Number((m.hit_rate ?? 0).toFixed?.(2) ?? m.hit_rate ?? 0),
      avgReturn: Number((m.avg_return ?? 0).toFixed?.(2) ?? m.avg_return ?? 0),
      lastUpdated: m.updated_at,
    })),
    totalOutcomes: count ?? 0,
  });
}

async function refreshOutcomes() {
  if (!supabaseUrl || !supabaseKey) return;
  const supabase = createClient(supabaseUrl, supabaseKey);
  const minHorizon = Math.min(...HORIZONS);
  const { data: predictions } = await supabase
    .from("predictions")
    .select("id,symbol,prediction,created_at")
    .lte("created_at", new Date(Date.now() - minHorizon * 24 * 60 * 60 * 1000).toISOString())
    .order("created_at", { ascending: false })
    .limit(1000);
  const rows = (predictions ?? []) as PredictionRow[];
  if (rows.length === 0) return;

  const symbols = Array.from(new Set(rows.map((r) => r.symbol)));
  const yahooMap = await getYahooSymbols(symbols);
  const chartCache = new Map<string, Array<{ t: number; close: number }>>();
  const inserts: OutcomeInsert[] = [];

  for (const row of rows) {
    const yf = yahooMap.get(row.symbol) ?? `${row.symbol}.NS`;
    const series = await getSeries(chartCache, yf);
    if (series.length === 0) continue;
    const createdTs = new Date(row.created_at).getTime();
    const entry = nearestCloseAtOrAfter(series, createdTs);
    if (!entry) continue;

    for (const h of HORIZONS) {
      const horizonMatured = Date.now() >= createdTs + h * 24 * 60 * 60 * 1000;
      if (!horizonMatured) continue;
      const targetTs = createdTs + h * 24 * 60 * 60 * 1000;
      const realized = nearestCloseAtOrAfter(series, targetTs);
      if (!realized) continue;
      const ret = ((realized.close - entry.close) / entry.close) * 100;
      const actualDir: "UP" | "DOWN" = ret >= 0 ? "UP" : "DOWN";
      inserts.push({
        prediction_id: row.id,
        symbol: row.symbol,
        horizon_days: h,
        entry_price: round(entry.close),
        realized_price: round(realized.close),
        expected_direction: row.prediction,
        actual_direction: actualDir,
        is_hit: actualDir === row.prediction,
        realized_return_pct: round(ret),
        evaluated_at: new Date().toISOString(),
      });
    }
  }

  if (inserts.length > 0) {
    await supabase.from("actual_outcomes").upsert(inserts, { onConflict: "prediction_id,horizon_days" });
  }
}

async function refreshMetrics() {
  if (!supabaseUrl || !supabaseKey) return;
  const supabase = createClient(supabaseUrl, supabaseKey);
  const { data: outcomes } = await supabase
    .from("actual_outcomes")
    .select("horizon_days,is_hit,realized_return_pct");
  const rows = outcomes ?? [];
  const now = new Date().toISOString();
  const metrics = HORIZONS.map((h) => {
    const subset = rows.filter((r) => r.horizon_days === h);
    const total = subset.length;
    const hits = subset.filter((r) => r.is_hit).length;
    const avg = total > 0 ? subset.reduce((a, r) => a + (r.realized_return_pct ?? 0), 0) / total : 0;
    return {
      horizon_days: h,
      total_predictions: total,
      hit_rate: total > 0 ? (hits / total) * 100 : 0,
      avg_return: avg,
      updated_at: now,
    };
  });
  await supabase.from("model_metrics").upsert(metrics, { onConflict: "horizon_days" });
}

async function getYahooSymbols(
  symbols: string[],
): Promise<Map<string, string>> {
  if (!supabaseUrl || !supabaseKey) return new Map<string, string>();
  const supabase = createClient(supabaseUrl, supabaseKey);
  const { data } = await supabase.from("indian_stocks").select("symbol,yf_symbol").in("symbol", symbols);
  const map = new Map<string, string>();
  for (const row of data ?? []) map.set(row.symbol, row.yf_symbol);
  return map;
}

async function getSeries(
  cache: Map<string, Array<{ t: number; close: number }>>,
  yahooSymbol: string,
): Promise<Array<{ t: number; close: number }>> {
  if (cache.has(yahooSymbol)) return cache.get(yahooSymbol)!;
  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?range=1y&interval=1d`,
      { cache: "no-store" },
    );
    if (!res.ok) return [];
    const json = (await res.json()) as {
      chart?: {
        result?: { timestamp?: number[]; indicators?: { quote?: { close?: Array<number | null> }[] } }[];
      };
    };
    const ts = json.chart?.result?.[0]?.timestamp ?? [];
    const closes = json.chart?.result?.[0]?.indicators?.quote?.[0]?.close ?? [];
    const out: Array<{ t: number; close: number }> = [];
    for (let i = 0; i < ts.length; i += 1) {
      const c = closes[i];
      if (typeof c === "number") out.push({ t: ts[i] * 1000, close: c });
    }
    cache.set(yahooSymbol, out);
    return out;
  } catch {
    return [];
  }
}

function nearestCloseAtOrAfter(
  series: Array<{ t: number; close: number }>,
  ts: number,
): { t: number; close: number } | null {
  for (const row of series) if (row.t >= ts) return row;
  return series.length ? series[series.length - 1] : null;
}

function round(v: number): number {
  return Number(v.toFixed(4));
}

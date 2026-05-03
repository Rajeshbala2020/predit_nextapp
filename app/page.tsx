"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect } from "react";

import NewsList from "@/components/NewsList";
import IndianStockInsightsCard from "@/components/IndianStockInsightsCard";
import ModelPerformanceCard from "@/components/ModelPerformanceCard";
import PredictionCard from "@/components/PredictionCard";
import SearchBar from "@/components/SearchBar";
import SiteTopNav from "@/components/SiteTopNav";
import StockChart from "@/components/StockChart";
import { useSession } from "@/hooks/useSession";
import { fetchIndianStockInsights, fetchModelPerformance, fetchNews, fetchPredictions, predictAndStore } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { useStockStore } from "@/store/useStockStore";

export default function Home() {
  const { user, loading: sessionLoading } = useSession();
  const queryClient = useQueryClient();
  const { symbol, setSymbol, toastMessage, setToastMessage } = useStockStore();

  const predictionsQuery = useQuery({
    queryKey: ["predictions", symbol],
    queryFn: () => fetchPredictions(symbol),
    enabled: symbol.trim().length >= 3,
  });

  const newsQuery = useQuery({
    queryKey: ["news", symbol],
    queryFn: () => fetchNews(symbol),
    enabled: symbol.trim().length >= 3,
  });

  const insightsQuery = useQuery({
    queryKey: ["indian-insights", symbol],
    queryFn: () => fetchIndianStockInsights(symbol),
    enabled: symbol.trim().length >= 3,
  });
  const performanceQuery = useQuery({
    queryKey: ["model-performance"],
    queryFn: () => fetchModelPerformance(true),
    staleTime: 60_000,
  });

  const predictMutation = useMutation({
    mutationFn: () => predictAndStore(symbol),
    onSuccess: (payload) => {
      queryClient.invalidateQueries({ queryKey: ["predictions", symbol] });
      setToastMessage(`${payload.symbol}: ${payload.prediction} (${payload.confidence.toFixed(1)}%)`);
    },
  });

  useEffect(() => {
    if (!supabase) return;
    const sb = supabase;
    const channel = sb
      .channel("predictions-feed")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "predictions" },
        (payload) => {
          const row = payload.new as { symbol?: string; prediction?: string; confidence?: number };
          if (!row.symbol) return;
          queryClient.invalidateQueries({ queryKey: ["predictions", row.symbol] });
          setToastMessage(`${row.symbol}: ${row.prediction} (${Number(row.confidence ?? 0).toFixed(1)}%)`);
        },
      )
      .subscribe();

    return () => {
      sb.removeChannel(channel);
    };
  }, [queryClient, setToastMessage]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 3500);
    return () => clearTimeout(timer);
  }, [toastMessage, setToastMessage]);

  const latest = predictionsQuery.data?.[0] ?? null;
  const chartPoints =
    (predictionsQuery.data?.length ?? 0) > 0
      ? (predictionsQuery.data ?? [])
      : insightsQuery.data
        ? [
            {
              id: -1,
              symbol,
              prediction: insightsQuery.data.nextDayDirection,
              confidence: insightsQuery.data.confidence,
              created_at: new Date().toISOString(),
            },
          ]
        : [];

  const hasSymbol = symbol.trim().length >= 3;

  return (
    <main className="app-shell content-shell">
      <div className="glass-card mb-4 rounded-2xl p-4 sm:rounded-3xl sm:p-5 lg:p-6">
        <div className="flex items-start justify-between gap-3 sm:items-center">
          <div className="max-w-3xl">
            <div className="mb-2 inline-flex items-center rounded-full border border-indigo-200/80 bg-indigo-50/80 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 dark:border-indigo-800/70 dark:bg-indigo-950/50 dark:text-indigo-200 sm:px-3 sm:py-1 sm:text-xs">
              NSE live intelligence
            </div>
            <h1 className="text-2xl font-black leading-[1.08] text-zinc-950 dark:text-zinc-50 sm:text-4xl">
              Indian Stock Intelligence Dashboard
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-5 text-zinc-600 dark:text-zinc-300 sm:mt-2 sm:text-base sm:leading-7">
              Live details, news context, and short-horizon forecast for NSE stocks
            </p>
          </div>
          <SiteTopNav user={user} sessionLoading={sessionLoading} />
        </div>
      </div>

      {toastMessage && (
        <div className="mb-4 rounded-2xl border border-emerald-300 bg-emerald-50/90 px-4 py-3 text-sm font-medium text-emerald-800 shadow-sm dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          New prediction: {toastMessage}
        </div>
      )}

      <div className="surface-card grid items-end gap-3 rounded-2xl p-3 sm:p-4 lg:grid-cols-12">
        <div className="lg:col-span-9">
          <SearchBar initialSymbol={symbol} onSymbolChange={setSymbol} />
        </div>
        <div className="lg:col-span-3">
          <button
            type="button"
            onClick={() => predictMutation.mutate()}
            disabled={predictMutation.isPending || !hasSymbol}
            className="group flex h-12 w-full items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-blue-600 to-teal-500 px-4 text-center text-sm font-bold text-white shadow-lg shadow-indigo-500/20 transition duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-indigo-500/25 disabled:cursor-not-allowed disabled:opacity-60 sm:h-[58px] dark:from-indigo-500 dark:via-blue-500 dark:to-teal-400"
          >
            <span className="flex items-center gap-3">
              {predictMutation.isPending && <span className="button-spinner" />}
              <span>
                <span className="block text-sm leading-5 sm:text-base">{predictMutation.isPending ? "Predicting..." : "Predict & Store"}</span>
                <span className="hidden text-xs font-semibold text-white/85 sm:mt-0.5 sm:block">
                  {predictMutation.isPending ? "Running latest context" : "Generate latest forecast"}
                </span>
              </span>
            </span>
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <Link href={`/stock/${symbol}`} className="inline-flex items-center rounded-full border border-indigo-200 bg-white/70 px-3 py-1.5 text-sm font-semibold text-indigo-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50 dark:border-indigo-800 dark:bg-zinc-900/70 dark:text-indigo-200 dark:hover:bg-indigo-950/50">
            Open detailed symbol page
          </Link>
          {user ? (
            <Link
              href="/watchlist"
              className="inline-flex items-center rounded-full border border-zinc-200 bg-white/70 px-3 py-1.5 text-sm font-semibold text-zinc-700 shadow-sm transition hover:border-indigo-200 hover:bg-indigo-50/80 dark:border-zinc-700 dark:bg-zinc-900/70 dark:text-zinc-200 dark:hover:border-indigo-800 dark:hover:bg-indigo-950/40"
            >
              My watchlist
            </Link>
          ) : null}
        </div>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">Current symbol: <span className="font-semibold text-zinc-700 dark:text-zinc-200">{symbol}</span></p>
      </div>

      <div className="mt-5 grid items-stretch gap-4 lg:grid-cols-12">
        <div className="h-full lg:col-span-4">
          <PredictionCard
            prediction={latest}
            isLoading={predictionsQuery.isLoading || predictMutation.isPending}
            error={predictionsQuery.error instanceof Error ? predictionsQuery.error.message : undefined}
          />
        </div>
        <div className="h-full lg:col-span-8">
          <StockChart points={chartPoints} isLoading={predictionsQuery.isLoading || insightsQuery.isLoading} />
        </div>
      </div>

      <div className="mt-5">
        <IndianStockInsightsCard
          insights={insightsQuery.data}
          isLoading={insightsQuery.isLoading}
          error={insightsQuery.error instanceof Error ? insightsQuery.error.message : undefined}
        />
      </div>

      <div className="mt-5">
        <ModelPerformanceCard
          performance={performanceQuery.data}
          isLoading={performanceQuery.isLoading}
          error={performanceQuery.error instanceof Error ? performanceQuery.error.message : undefined}
        />
      </div>

      <div className="mt-5">
        <NewsList items={newsQuery.data ?? []} isLoading={newsQuery.isLoading} />
      </div>
    </main>
  );
}

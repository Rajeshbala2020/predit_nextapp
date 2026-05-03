"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";

import IndianStockInsightsCard from "@/components/IndianStockInsightsCard";
import PredictionCard from "@/components/PredictionCard";
import SiteTopNav from "@/components/SiteTopNav";
import StockChart from "@/components/StockChart";
import { useSession } from "@/hooks/useSession";
import { fetchIndianStockInsights, fetchPredictions } from "@/lib/api";

export default function StockSymbolPage() {
  const { user, loading: sessionLoading } = useSession();
  const params = useParams<{ symbol: string }>();
  const symbol = decodeURIComponent(params.symbol ?? "GOLDBEES").toUpperCase();

  const predictionsQuery = useQuery({
    queryKey: ["predictions", symbol],
    queryFn: () => fetchPredictions(symbol),
  });

  const insightsQuery = useQuery({
    queryKey: ["indian-insights", symbol],
    queryFn: () => fetchIndianStockInsights(symbol),
    enabled: symbol.trim().length >= 1,
  });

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

  return (
    <main className="app-shell content-shell">
      <div className="glass-card mb-4 rounded-2xl p-4 sm:rounded-3xl sm:p-5 lg:p-6">
        <div className="flex items-start justify-between gap-3 sm:items-center">
          <div className="min-w-0">
            <div className="mb-2 inline-flex items-center rounded-full border border-indigo-200/80 bg-indigo-50/80 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 dark:border-indigo-800/70 dark:bg-indigo-950/50 dark:text-indigo-200 sm:px-3 sm:py-1 sm:text-xs">
              Symbol detail
            </div>
            <h1 className="text-2xl font-black leading-[1.08] text-zinc-950 dark:text-zinc-50 sm:text-4xl">
              {symbol}
            </h1>
            <p className="mt-1.5 text-sm leading-5 text-zinc-600 dark:text-zinc-300 sm:mt-2 sm:text-base sm:leading-7">
              Prediction history, confidence trend, and NSE insight context
            </p>
          </div>
          <SiteTopNav user={user} sessionLoading={sessionLoading} />
        </div>
      </div>

      <div className="mb-3">
        <Link href="/" className="inline-flex items-center rounded-full border border-indigo-200 bg-white/70 px-3 py-1.5 text-sm font-semibold text-indigo-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50 dark:border-indigo-800 dark:bg-zinc-900/70 dark:text-indigo-200 dark:hover:bg-indigo-950/50">
          Back to dashboard
        </Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-4">
        <PredictionCard
          prediction={predictionsQuery.data?.[0] ?? null}
          isLoading={predictionsQuery.isLoading}
          error={predictionsQuery.error instanceof Error ? predictionsQuery.error.message : undefined}
        />
        </div>
        <div className="lg:col-span-8">
          <StockChart
            points={chartPoints}
            isLoading={predictionsQuery.isLoading || insightsQuery.isLoading}
          />
        </div>
      </div>

      <div className="mt-5">
        <IndianStockInsightsCard
          insights={insightsQuery.data}
          isLoading={insightsQuery.isLoading}
          error={insightsQuery.error instanceof Error ? insightsQuery.error.message : undefined}
        />
      </div>
    </main>
  );
}

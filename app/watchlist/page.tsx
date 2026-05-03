"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import SiteTopNav from "@/components/SiteTopNav";
import { addWatchlistSymbol, fetchWatchlist, removeWatchlistSymbol, searchIndianStocks } from "@/lib/api";
import type { IndianStockLite } from "@/lib/types";
import { sanitizeIndianStockSearchQuery } from "@/lib/symbol";
import { useSession } from "@/hooks/useSession";

function stockInitials(symbol: string, company?: string | null) {
  const c = company?.trim();
  if (c) {
    const parts = c.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      const a = parts[0][0] ?? "";
      const b = parts[parts.length - 1][0] ?? "";
      return `${a}${b}`.toUpperCase().slice(0, 2);
    }
    return c.slice(0, 2).toUpperCase();
  }
  return symbol.slice(0, 2).toUpperCase();
}

export default function WatchlistPage() {
  const { user, loading: sessionLoading } = useSession();
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [results, setResults] = useState<IndianStockLite[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [focused, setFocused] = useState(false);

  const listQuery = useQuery({
    queryKey: ["watchlist"],
    queryFn: fetchWatchlist,
    enabled: !!user,
  });

  const addMutation = useMutation({
    mutationFn: (symbol: string) => addWatchlistSymbol(symbol),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["watchlist"] });
      setQuery("");
      setDebouncedQuery("");
      setResults([]);
    },
  });

  const removeMutation = useMutation({
    mutationFn: (symbol: string) => removeWatchlistSymbol(symbol),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["watchlist"] }),
  });

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(sanitizeIndianStockSearchQuery(query)), 280);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    const q = debouncedQuery;
    if (q.length < 2) {
      return;
    }

    let cancelled = false;
    void (async () => {
      if (!cancelled) setSearchLoading(true);
      try {
        const rows = await searchIndianStocks(q, 12);
        if (!cancelled) setResults(rows);
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setSearchLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [debouncedQuery]);

  const showDropdown = focused && debouncedQuery.length >= 2;
  const showEmptyHint = showDropdown && !searchLoading && results.length === 0;

  return (
    <main className="app-shell content-shell">
      <div className="glass-card mb-4 rounded-2xl p-4 sm:rounded-3xl sm:p-5 lg:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1">
            <div className="mb-2 inline-flex items-center rounded-full border border-indigo-200/80 bg-indigo-50/80 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 dark:border-indigo-800/70 dark:bg-indigo-950/50 dark:text-indigo-200">
              Watchlist
            </div>
            <h1 className="text-2xl font-black tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-3xl">
              Your watchlist
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
              Search by <span className="font-semibold text-zinc-800 dark:text-zinc-200">ticker</span> or{" "}
              <span className="font-semibold text-zinc-800 dark:text-zinc-200">company name</span>. Tap a row to add;
              open any saved name for charts and insights. Alerts fire on conviction shifts and direction changes.
            </p>
            <Link
              href="/"
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 transition hover:text-indigo-800 dark:text-indigo-300 dark:hover:text-indigo-200"
            >
              <span aria-hidden>←</span> Back to dashboard
            </Link>
          </div>
          <SiteTopNav user={user} sessionLoading={sessionLoading} />
        </div>
      </div>

      <section className="surface-card rounded-2xl p-4 shadow-sm sm:p-6">
        <label htmlFor="watchlist-search" className="mb-1 block text-xs font-bold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
          Add to watchlist
        </label>
        <p className="mb-3 text-xs text-zinc-500 dark:text-zinc-400">Matches NSE/BSE symbol or company name (e.g. &quot;TCS&quot; or &quot;Tata Consultancy&quot;).</p>
        <div className="relative">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" aria-hidden>
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M11 18a7 7 0 100-14 7 7 0 000 14z" />
            </svg>
          </span>
          <input
            id="watchlist-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setTimeout(() => setFocused(false), 180)}
            placeholder="Symbol or company name…"
            autoComplete="off"
            className="h-[52px] w-full rounded-xl border border-zinc-200/90 bg-white/95 py-3 pl-11 pr-4 text-base font-medium text-zinc-900 shadow-inner outline-none ring-zinc-200/80 transition placeholder:text-zinc-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-200/80 dark:border-zinc-600 dark:bg-zinc-950/90 dark:text-zinc-100 dark:ring-zinc-700 dark:focus:border-indigo-500 dark:focus:ring-indigo-900/60"
          />
          {searchLoading && debouncedQuery.length >= 2 && (
            <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2">
              <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600 dark:border-zinc-600 dark:border-t-indigo-400" />
            </span>
          )}

          {showDropdown && (
            <div
              className="absolute left-0 right-0 z-30 mt-2 max-h-[min(22rem,55vh)] overflow-hidden rounded-2xl border border-zinc-200/90 bg-white/95 py-1 shadow-2xl backdrop-blur-md dark:border-zinc-600 dark:bg-zinc-900/95"
              role="listbox"
            >
              {searchLoading && results.length === 0 && (
                <p className="px-4 py-6 text-center text-sm text-zinc-500 dark:text-zinc-400">Searching…</p>
              )}
              {showEmptyHint && (
                <p className="px-4 py-6 text-center text-sm text-zinc-500 dark:text-zinc-400">No matches. Try another name or symbol.</p>
              )}
              {results.map((row) => (
                <button
                  key={`${row.exchange}-${row.symbol}`}
                  type="button"
                  role="option"
                  aria-selected="false"
                  className="flex w-full items-start gap-3 border-b border-zinc-100 px-3 py-3 text-left transition last:border-0 hover:bg-indigo-50/90 dark:border-zinc-800 dark:hover:bg-indigo-950/35"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => addMutation.mutate(row.symbol)}
                >
                  <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-teal-500 text-xs font-black text-white shadow-sm">
                    {stockInitials(row.symbol, row.company_name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-baseline gap-2">
                      <span className="font-bold text-zinc-900 dark:text-zinc-50">{row.symbol}</span>
                      <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                        {row.exchange}
                      </span>
                    </span>
                    <span className="mt-0.5 line-clamp-2 text-sm leading-snug text-zinc-600 dark:text-zinc-400">{row.company_name}</span>
                  </span>
                  <span className="shrink-0 self-center rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm dark:bg-indigo-500">
                    Add
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
        {debouncedQuery.length === 1 && focused && (
          <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">Enter one more character to search.</p>
        )}
        {addMutation.isError && (
          <p className="mt-3 rounded-xl border border-red-200 bg-red-50/90 px-3 py-2 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
            {addMutation.error instanceof Error ? addMutation.error.message : "Could not add symbol"}
          </p>
        )}
      </section>

      <section className="mt-8">
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-black text-zinc-900 dark:text-zinc-50 sm:text-xl">Saved symbols</h2>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">Tap a card for full details and charts.</p>
          </div>
          {!listQuery.isLoading && (listQuery.data?.length ?? 0) > 0 && (
            <span className="rounded-full bg-zinc-200/80 px-2.5 py-0.5 text-xs font-bold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
              {listQuery.data?.length}
            </span>
          )}
        </div>

        {listQuery.isLoading && (
          <div className="flex items-center gap-2 rounded-2xl border border-zinc-200/80 bg-white/60 px-4 py-8 dark:border-zinc-700 dark:bg-zinc-900/40">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-zinc-200 border-t-indigo-600 dark:border-zinc-600 dark:border-t-indigo-400" />
            <span className="text-sm text-zinc-600 dark:text-zinc-400">Loading your list…</span>
          </div>
        )}
        {listQuery.isError && (
          <p className="rounded-xl border border-red-200 bg-red-50/90 px-4 py-3 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200">
            {listQuery.error instanceof Error ? listQuery.error.message : "Failed to load"}
          </p>
        )}
        {!listQuery.isLoading && (listQuery.data?.length ?? 0) === 0 && (
          <div className="rounded-2xl border border-dashed border-zinc-300/90 bg-white/50 px-6 py-12 text-center dark:border-zinc-600 dark:bg-zinc-900/30">
            <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400">Nothing saved yet.</p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-500">Use the search above — by code or company name — then pick a result to add.</p>
          </div>
        )}

        <ul className="space-y-3">
          {(listQuery.data ?? []).map((row) => (
            <li key={row.id}>
              <div className="group surface-card flex overflow-hidden rounded-2xl border border-zinc-200/90 shadow-sm transition hover:border-indigo-200/80 hover:shadow-md dark:border-zinc-700/90 dark:hover:border-indigo-800/60">
                <Link
                  href={`/stock/${encodeURIComponent(row.symbol)}`}
                  className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3.5 transition hover:bg-indigo-50/50 dark:hover:bg-indigo-950/25"
                >
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-teal-500 text-sm font-black text-white shadow-md">
                    {stockInitials(row.symbol, row.company_name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-lg font-black tracking-tight text-zinc-900 dark:text-zinc-50">{row.symbol}</span>
                      {row.exchange ? (
                        <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                          {row.exchange}
                        </span>
                      ) : null}
                    </span>
                    {row.company_name ? (
                      <span className="mt-0.5 line-clamp-2 text-sm text-zinc-600 dark:text-zinc-400">{row.company_name}</span>
                    ) : (
                      <span className="mt-0.5 text-xs text-zinc-400 dark:text-zinc-500">—</span>
                    )}
                  </span>
                  <span className="hidden shrink-0 text-zinc-400 transition group-hover:text-indigo-600 sm:inline dark:text-zinc-500 dark:group-hover:text-indigo-400">
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                    </svg>
                  </span>
                </Link>
                <div className="flex shrink-0 items-stretch border-l border-zinc-200/80 dark:border-zinc-700">
                  <button
                    type="button"
                    className="flex items-center gap-1.5 px-3 text-xs font-bold text-zinc-500 transition hover:bg-red-50 hover:text-red-700 dark:text-zinc-400 dark:hover:bg-red-950/50 dark:hover:text-red-300 sm:px-4 sm:text-sm"
                    onClick={() => removeMutation.mutate(row.symbol)}
                    disabled={removeMutation.isPending}
                    aria-label={`Remove ${row.symbol} from watchlist`}
                  >
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                    <span className="hidden sm:inline">Remove</span>
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

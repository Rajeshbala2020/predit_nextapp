"use client";

import { useEffect, useRef, useState } from "react";
import { searchIndianStocks } from "@/lib/api";
import type { IndianStockLite } from "@/lib/types";
import { isValidSymbol, sanitizeIndianStockSearchQuery, sanitizeSymbolInput } from "@/lib/symbol";

type Props = {
  initialSymbol: string;
  onSymbolChange: (symbol: string) => void;
};

function shouldPublishTypedSymbol(sym: string): boolean {
  if (!sym) return false;
  if (/^\d+$/.test(sym)) return sym.length >= 5;
  return sym.length >= 3;
}

export default function SearchBar({ initialSymbol, onSymbolChange }: Props) {
  const [value, setValue] = useState(initialSymbol);
  const [results, setResults] = useState<IndianStockLite[]>([]);
  const [isFocused, setIsFocused] = useState(false);
  const lastExternalSymbol = useRef(initialSymbol);

  useEffect(() => {
    if (initialSymbol === lastExternalSymbol.current) return;
    lastExternalSymbol.current = initialSymbol;
    setValue(initialSymbol);
  }, [initialSymbol]);

  useEffect(() => {
    const q = sanitizeIndianStockSearchQuery(value);
    if (q.length < 2) {
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const rows = await searchIndianStocks(q, 10);
        setResults(rows);
      } catch {
        setResults([]);
      }
    }, 280);

    return () => clearTimeout(timer);
  }, [value]);

  useEffect(() => {
    const sym = sanitizeSymbolInput(value);
    const timer = setTimeout(() => {
      if (!shouldPublishTypedSymbol(sym) || !isValidSymbol(sym)) return;
      onSymbolChange(sym);
    }, 450);
    return () => clearTimeout(timer);
  }, [value, onSymbolChange]);

  function onPick(row: IndianStockLite) {
    setValue(row.symbol);
    onSymbolChange(row.symbol);
    setResults([]);
    setIsFocused(false);
  }

  const searchQuery = sanitizeIndianStockSearchQuery(value);

  return (
    <div className="relative w-full">
      <label htmlFor="symbol" className="mb-1.5 block text-sm font-bold text-zinc-800 dark:text-zinc-100">
        Search Indian stock
      </label>
      <p className="mb-2 text-xs text-zinc-500 dark:text-zinc-400">Type a ticker (e.g. GOLDBEES) or company name — results show code and name.</p>
      <input
        id="symbol"
        value={value}
        onChange={(e) => setValue(sanitizeIndianStockSearchQuery(e.target.value))}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setTimeout(() => setIsFocused(false), 150)}
        placeholder="GOLDBEES, RELIANCE, or company name…"
        autoComplete="off"
        className="h-12 w-full rounded-xl border border-zinc-200 bg-white/95 px-4 text-base font-medium text-zinc-900 outline-none transition placeholder:text-sm placeholder:font-medium placeholder:text-zinc-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-200 dark:border-zinc-700 dark:bg-zinc-950/90 dark:text-zinc-100 dark:focus:ring-indigo-900 sm:h-[58px]"
      />
      {isFocused && searchQuery.length >= 2 && results.length > 0 && (
        <div className="absolute left-0 right-0 z-40 mt-2 max-h-80 overflow-y-auto overscroll-contain rounded-xl border border-zinc-200 bg-white p-1 shadow-2xl dark:border-zinc-700 dark:bg-zinc-900">
          {results.map((row) => (
            <button
              key={`${row.exchange}-${row.symbol}`}
              type="button"
              className="block w-full rounded-lg px-3 py-2.5 text-left transition hover:bg-indigo-50 dark:hover:bg-zinc-800"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onPick(row)}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm font-black tracking-tight text-zinc-900 dark:text-zinc-50">{row.symbol}</p>
                <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                  {row.exchange}
                </span>
              </div>
              <p className="mt-1 line-clamp-2 text-xs leading-snug text-zinc-600 dark:text-zinc-300">{row.company_name}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

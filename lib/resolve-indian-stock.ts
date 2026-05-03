import type { SupabaseClient } from "@supabase/supabase-js";

import { BSE_SCRIP_YF_OVERRIDES } from "@/lib/bse-yahoo-aliases";

export type ResolvedIndianStockRow = {
  symbol: string;
  company_name: string;
  exchange: "NSE" | "BSE";
  yf_symbol: string;
  isin_number?: string | null;
  date_of_listing?: string | null;
  face_value?: number | null;
  paid_up_value?: number | null;
  market_lot?: number | null;
  series?: string | null;
};

type YahooQuoteHit = {
  symbol?: string;
  regularMarketPrice?: number;
  longName?: string;
  shortName?: string;
};

function isNumericBseTicker(symbol: string): boolean {
  return /^\d{5,7}$/.test(symbol);
}

async function fetchYahooQuote(yfSymbol: string): Promise<YahooQuoteHit | null> {
  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v7/finance/quote?symbols=${encodeURIComponent(yfSymbol)}`,
      { cache: "no-store" },
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { quoteResponse?: { result?: YahooQuoteHit[] } };
    const row = json.quoteResponse?.result?.[0];
    if (!row?.symbol) return null;
    const price = row.regularMarketPrice;
    if (typeof price !== "number" || !Number.isFinite(price) || price <= 0) return null;
    return row;
  } catch {
    return null;
  }
}

async function yahooSearchQuotes(symbol: string): Promise<ResolvedIndianStockRow | null> {
  try {
    const res = await fetch(
      `https://query2.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(symbol)}&quotesCount=12`,
      { cache: "no-store" },
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      quotes?: { symbol?: string; longname?: string; shortname?: string; exchange?: string }[];
    };
    const quotes = json.quotes ?? [];
    const want = symbol.toUpperCase();
    let fallback: ResolvedIndianStockRow | null = null;
    for (const q of quotes) {
      const sym = q.symbol ?? "";
      if (!sym.endsWith(".NS") && !sym.endsWith(".BO")) continue;
      const base = sym.slice(0, -3).toUpperCase();
      const exchange: "NSE" | "BSE" = sym.endsWith(".NS") ? "NSE" : "BSE";
      const row: ResolvedIndianStockRow = {
        symbol: base,
        company_name: q.longname ?? q.shortname ?? base,
        exchange,
        yf_symbol: sym,
      };
      if (base === want) return row;
      if (!fallback) fallback = row;
    }
    return fallback;
  } catch {
    return null;
  }
}

/**
 * When a ticker is missing from `indian_stocks`, resolve it via Yahoo (NSE .NS / BSE .BO)
 * so insights and ML can still run. Caller may persist this row to Supabase.
 */
export async function resolveIndianStockBySymbol(rawSymbol: string): Promise<ResolvedIndianStockRow | null> {
  const symbol = rawSymbol.trim().toUpperCase();
  if (!symbol) return null;

  if (isNumericBseTicker(symbol)) {
    const yfOverride = BSE_SCRIP_YF_OVERRIDES[symbol];
    if (yfOverride) {
      const row = await fetchYahooQuote(yfOverride);
      if (row) {
        return {
          symbol,
          company_name: row.longName ?? row.shortName ?? symbol,
          exchange: yfOverride.endsWith(".NS") ? "NSE" : "BSE",
          yf_symbol: yfOverride,
        };
      }
    }
  }

  const order = isNumericBseTicker(symbol)
    ? ([
        { yf: `${symbol}.BO`, exchange: "BSE" as const },
        { yf: `${symbol}.NS`, exchange: "NSE" as const },
      ] as const)
    : ([
        { yf: `${symbol}.NS`, exchange: "NSE" as const },
        { yf: `${symbol}.BO`, exchange: "BSE" as const },
      ] as const);

  for (const { yf, exchange } of order) {
    const row = await fetchYahooQuote(yf);
    if (row) {
      return {
        symbol,
        company_name: row.longName ?? row.shortName ?? symbol,
        exchange,
        yf_symbol: yf,
      };
    }
  }

  return yahooSearchQuotes(symbol);
}

/** Best-effort: add resolved row to `indian_stocks` when RLS allows insert/upsert. */
export async function tryPersistResolvedIndianStock(
  supabase: SupabaseClient,
  row: ResolvedIndianStockRow,
): Promise<void> {
  try {
    const payload = {
      exchange: row.exchange,
      symbol: row.symbol,
      company_name: row.company_name,
      yf_symbol: row.yf_symbol,
      isin_number: row.isin_number ?? null,
      date_of_listing: row.date_of_listing ?? null,
      face_value: row.face_value ?? null,
      paid_up_value: row.paid_up_value ?? null,
      market_lot: row.market_lot ?? null,
      series: row.series ?? null,
    };
    const { error: upErr } = await supabase.from("indian_stocks").upsert(payload, { onConflict: "exchange,symbol" });
    if (upErr) {
      await supabase.from("indian_stocks").insert({
        exchange: row.exchange,
        symbol: row.symbol,
        company_name: row.company_name,
        yf_symbol: row.yf_symbol,
      });
    }
  } catch {
    /* Anon role may lack insert/upsert on indian_stocks; resolution still works. */
  }
}

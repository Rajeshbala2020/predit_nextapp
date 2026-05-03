import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

import { BSE_SCRIP_YF_OVERRIDES } from "@/lib/bse-yahoo-aliases";
import type { NewsItem } from "@/lib/types";
import {
  resolveIndianStockBySymbol,
  tryPersistResolvedIndianStock,
  type ResolvedIndianStockRow,
} from "@/lib/resolve-indian-stock";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const POSITIVE_WORDS = ["gain", "growth", "beat", "strong", "up", "rise", "bullish", "surge", "profit", "buy"];
const NEGATIVE_WORDS = ["drop", "fall", "weak", "down", "decline", "bearish", "loss", "slump", "risk", "sell"];

type YahooQuote = {
  regularMarketPrice?: number;
  regularMarketChangePercent?: number;
  currency?: string;
  regularMarketOpen?: number;
  regularMarketDayHigh?: number;
  regularMarketDayLow?: number;
  regularMarketVolume?: number;
  averageDailyVolume3Month?: number;
  marketCap?: number;
  trailingPE?: number;
  longName?: string;
  fiftyTwoWeekHigh?: number;
  fiftyTwoWeekLow?: number;
  regularMarketPreviousClose?: number;
};

type YahooAssetProfile = {
  longBusinessSummary?: string;
  sector?: string;
  industry?: string;
  website?: string;
};

type YahooPriceModule = {
  regularMarketPrice?: { raw?: number };
  regularMarketChangePercent?: { raw?: number };
  regularMarketDayHigh?: { raw?: number };
  regularMarketDayLow?: { raw?: number };
  regularMarketVolume?: { raw?: number };
  marketCap?: { raw?: number };
  currency?: string;
  regularMarketPreviousClose?: { raw?: number };
};

type YahooSummaryDetail = {
  trailingPE?: { raw?: number };
  fiftyTwoWeekHigh?: { raw?: number };
  fiftyTwoWeekLow?: { raw?: number };
  beta?: { raw?: number };
  dividendYield?: { raw?: number };
};

type YahooDefaultKeyStatistics = {
  trailingEps?: { raw?: number };
};

type RssSource = {
  name: string;
  url: string;
};

type StoredPrediction = {
  prediction: "UP" | "DOWN";
  confidence: number;
  created_at: string;
};

const MAX_NEWS_ITEMS = 8;
const MAX_GOOGLE_ITEMS = 3;
const MAX_NEWS_AGE_DAYS = 21;
const MIN_RELEVANCE_SCORE = 2;

export async function GET(req: NextRequest) {
  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.json({ error: "Missing Supabase env variables" }, { status: 500 });
  }

  const rawSymbol = (req.nextUrl.searchParams.get("symbol") ?? "").trim().toUpperCase();
  if (!rawSymbol) {
    return NextResponse.json({ error: "symbol is required" }, { status: 400 });
  }

  const supabase = createClient(supabaseUrl, supabaseKey);
  const stockSelect =
    "symbol, company_name, exchange, yf_symbol, isin_number, date_of_listing, face_value, paid_up_value, market_lot";
  const isNumericBse = /^\d{5,7}$/.test(rawSymbol);

  let dbRow: {
    symbol: string;
    company_name: string;
    exchange: string;
    yf_symbol: string | null;
    isin_number: string | null;
    date_of_listing: string | null;
    face_value: number | null;
    paid_up_value: number | null;
    market_lot: number | null;
  } | null = null;

  if (isNumericBse) {
    const r = await supabase.from("indian_stocks").select(stockSelect).eq("symbol", rawSymbol).eq("exchange", "BSE").maybeSingle();
    if (r.error) return NextResponse.json({ error: r.error.message }, { status: 500 });
    dbRow = r.data;
  } else {
    const nse = await supabase.from("indian_stocks").select(stockSelect).eq("symbol", rawSymbol).eq("exchange", "NSE").maybeSingle();
    if (nse.error) return NextResponse.json({ error: nse.error.message }, { status: 500 });
    dbRow = nse.data;
    if (!dbRow) {
      const bse = await supabase.from("indian_stocks").select(stockSelect).eq("symbol", rawSymbol).eq("exchange", "BSE").maybeSingle();
      if (bse.error) return NextResponse.json({ error: bse.error.message }, { status: 500 });
      dbRow = bse.data;
    }
  }

  let stockRow: ResolvedIndianStockRow;
  if (dbRow) {
    const yfOverride = isNumericBse ? BSE_SCRIP_YF_OVERRIDES[rawSymbol] : undefined;
    stockRow = {
      symbol: dbRow.symbol,
      company_name: dbRow.company_name,
      exchange: dbRow.exchange === "BSE" ? "BSE" : "NSE",
      yf_symbol: yfOverride ?? dbRow.yf_symbol ?? `${dbRow.symbol}.NS`,
      isin_number: dbRow.isin_number ?? null,
      date_of_listing: dbRow.date_of_listing ?? null,
      face_value: dbRow.face_value ?? null,
      paid_up_value: dbRow.paid_up_value ?? null,
      market_lot: dbRow.market_lot ?? null,
      series: null,
    };
  } else {
    const resolved = await resolveIndianStockBySymbol(rawSymbol);
    if (!resolved) {
      return NextResponse.json({ error: "Indian stock not found in master table" }, { status: 404 });
    }
    stockRow = resolved;
    void tryPersistResolvedIndianStock(supabase, resolved);
  }

  const { data: latestPrediction } = await supabase
    .from("predictions")
    .select("prediction, confidence, created_at")
    .eq("symbol", stockRow.symbol)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<StoredPrediction>();

  const yfSymbol = stockRow.yf_symbol ?? `${stockRow.symbol}.NS`;

  let quote: YahooQuote | null = null;
  let news: NewsItem[] = [];
  let summary: YahooAssetProfile | null = null;
  let keyStats: YahooDefaultKeyStatistics | null = null;
  let beta: number | undefined;
  let dividendYield: number | undefined;
  let fallbackLastPrice: number | null = null;
  let fallbackPrevClose: number | null = null;
  try {
    const quoteRes = await fetch(
      `https://query1.finance.yahoo.com/v7/finance/quote?symbols=${encodeURIComponent(yfSymbol)}`,
      { cache: "no-store" },
    );
    const quoteJson = (await quoteRes.json()) as { quoteResponse?: { result?: YahooQuote[] } };
    quote = quoteJson.quoteResponse?.result?.[0] ?? null;
  } catch {
    quote = null;
  }

  try {
    const chartRes = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yfSymbol)}?range=5d&interval=1d`,
      { cache: "no-store" },
    );
    const chartJson = (await chartRes.json()) as {
      chart?: { result?: { indicators?: { quote?: { close?: Array<number | null> }[] } }[] };
    };
    const closes = chartJson.chart?.result?.[0]?.indicators?.quote?.[0]?.close ?? [];
    const vals = closes.filter((n): n is number => typeof n === "number");
    if (vals.length >= 1) fallbackLastPrice = vals[vals.length - 1];
    if (vals.length >= 2) fallbackPrevClose = vals[vals.length - 2];
  } catch {
    fallbackLastPrice = null;
    fallbackPrevClose = null;
  }

  news = await fetchMarketNews({
    symbol: stockRow.symbol,
    companyName: stockRow.company_name,
    yfSymbol,
  });

  try {
    const summaryRes = await fetch(
      `https://query2.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(
        yfSymbol,
      )}?modules=assetProfile,price,summaryDetail,defaultKeyStatistics`,
      { cache: "no-store" },
    );
    const summaryJson = (await summaryRes.json()) as {
      quoteSummary?: {
        result?: {
          assetProfile?: YahooAssetProfile;
          price?: YahooPriceModule;
          summaryDetail?: YahooSummaryDetail;
          defaultKeyStatistics?: YahooDefaultKeyStatistics;
        }[];
      };
    };
    const detail = summaryJson.quoteSummary?.result?.[0];
    summary = detail?.assetProfile ?? null;
    keyStats = detail?.defaultKeyStatistics ?? null;
    beta = detail?.summaryDetail?.beta?.raw;
    dividendYield = detail?.summaryDetail?.dividendYield?.raw;
    if (detail?.price || detail?.summaryDetail) {
      quote = {
        ...quote,
        regularMarketPrice: quote?.regularMarketPrice ?? detail.price?.regularMarketPrice?.raw,
        regularMarketChangePercent:
          quote?.regularMarketChangePercent ?? detail.price?.regularMarketChangePercent?.raw,
        regularMarketOpen: quote?.regularMarketOpen ?? detail.price?.regularMarketPrice?.raw,
        regularMarketDayHigh: quote?.regularMarketDayHigh ?? detail.price?.regularMarketDayHigh?.raw,
        regularMarketDayLow: quote?.regularMarketDayLow ?? detail.price?.regularMarketDayLow?.raw,
        regularMarketVolume: quote?.regularMarketVolume ?? detail.price?.regularMarketVolume?.raw,
        averageDailyVolume3Month:
          quote?.averageDailyVolume3Month ?? detail.price?.regularMarketVolume?.raw,
        marketCap: quote?.marketCap ?? detail.price?.marketCap?.raw,
        trailingPE: quote?.trailingPE ?? detail.summaryDetail?.trailingPE?.raw,
        currency: quote?.currency ?? detail.price?.currency,
        fiftyTwoWeekHigh: quote?.fiftyTwoWeekHigh ?? detail.summaryDetail?.fiftyTwoWeekHigh?.raw,
        fiftyTwoWeekLow: quote?.fiftyTwoWeekLow ?? detail.summaryDetail?.fiftyTwoWeekLow?.raw,
        regularMarketPreviousClose:
          quote?.regularMarketPreviousClose ?? detail.price?.regularMarketPreviousClose?.raw,
      };
    }
  } catch {
    summary = null;
  }

  const price = quote?.regularMarketPrice ?? fallbackLastPrice ?? 0;
  const prevClose = quote?.regularMarketPreviousClose ?? fallbackPrevClose ?? price;
  const dayChange =
    quote?.regularMarketChangePercent ?? (prevClose > 0 ? ((price - prevClose) / prevClose) * 100 : 0);
  const sentiment = scoreSentiment(news);
  const trendScore = clamp((dayChange / 2) + computeMomentumFromPrice(price, prevClose), -6, 6);
  const combinedSignal = clamp(sentiment * 0.75 + trendScore * 0.9, -8, 8);
  const projectedDayMoveRaw = clamp(combinedSignal * 0.55 + dayChange * 0.2, -4, 4);
  const anchorDirection = latestPrediction?.prediction;
  const projectedDayMove = alignMoveToDirection(projectedDayMoveRaw, anchorDirection, 0.35);
  const projectedWeekMove = alignMoveToDirection(projectedDayMove * 2.2, anchorDirection, 0.65);
  const confidence = clamp(56 + Math.abs(combinedSignal) * 4.5 + Math.abs(dayChange) * 1.2, 56, 93);
  const newsQuality = computeNewsQuality(news, stockRow.symbol, stockRow.company_name);
  const horizons = buildForecastHorizons({
    currentPrice: price,
    dayMovePct: projectedDayMove,
    combinedSignal,
    baseConfidence: confidence,
    anchorDirection,
  });
  const featureReasons = buildFeatureReasons({
    dayChangePct: dayChange,
    sentimentScore: sentiment,
    trendScore,
    qualityLabel: newsQuality.label,
    peRatio: quote?.trailingPE,
    volume: quote?.regularMarketVolume,
    avgVolume: quote?.averageDailyVolume3Month,
    fiftyTwoWeekHigh: quote?.fiftyTwoWeekHigh,
    fiftyTwoWeekLow: quote?.fiftyTwoWeekLow,
    currentPrice: price,
  });
  const investmentView = deriveInvestmentView(horizons, newsQuality.label);
  const riskLevel = deriveRiskLevel({
    confidence,
    newsQualityLabel: newsQuality.label,
    dayChangePct: dayChange,
    combinedSignal,
  });

  const payload = {
    symbol: stockRow.symbol,
    companyName: stockRow.company_name,
    exchange: stockRow.exchange,
    yfSymbol,
    currency: quote?.currency ?? "INR",
    currentPrice: round(price),
    dayChangePercent: round(dayChange),
    previousClose: round(prevClose),
    open: quote?.regularMarketOpen,
    marketCap: quote?.marketCap,
    peRatio: quote?.trailingPE,
    eps: keyStats?.trailingEps?.raw,
    beta,
    dividendYield,
    dayHigh: quote?.regularMarketDayHigh,
    dayLow: quote?.regularMarketDayLow,
    volume: quote?.regularMarketVolume,
    avgVolume: quote?.averageDailyVolume3Month,
    fiftyTwoWeekHigh: quote?.fiftyTwoWeekHigh,
    fiftyTwoWeekLow: quote?.fiftyTwoWeekLow,
    nextDayDirection: anchorDirection ?? (projectedDayMove >= 0 ? "UP" : "DOWN"),
    nextDayTarget: round(price * (1 + projectedDayMove / 100)),
    weekDirection: projectedWeekMove >= 0 ? "UP" : "DOWN",
    weekTarget: round(price * (1 + projectedWeekMove / 100)),
    confidence: round(confidence),
    sector: summary?.sector,
    industry: summary?.industry,
    website: summary?.website,
    summary: summary?.longBusinessSummary,
    newsSentimentScore: round(sentiment),
    trendScore: round(trendScore),
    combinedSignal: round(combinedSignal),
    isinNumber: stockRow.isin_number ?? undefined,
    listingDate: stockRow.date_of_listing ?? undefined,
    faceValue: stockRow.face_value ?? undefined,
    paidUpValue: stockRow.paid_up_value ?? undefined,
    marketLot: stockRow.market_lot ?? undefined,
    newsQualityScore: newsQuality.score,
    newsQualityLabel: newsQuality.label,
    newsSourceMix: newsQuality.sourceMix,
    featureReasons,
    investmentView,
    riskLevel,
    horizons,
    news,
  };

  return NextResponse.json(payload);
}

function scoreSentiment(news: NewsItem[]): number {
  if (news.length === 0) return 0;
  let score = 0;
  for (const item of news) {
    const hay = `${item.title} ${item.summary}`.toLowerCase();
    for (const word of POSITIVE_WORDS) if (hay.includes(word)) score += 1;
    for (const word of NEGATIVE_WORDS) if (hay.includes(word)) score -= 1;
  }
  return score / news.length;
}

async function fetchMarketNews(input: {
  symbol: string;
  companyName: string;
  yfSymbol: string;
}): Promise<NewsItem[]> {
  const query = `${input.symbol} stock india`;
  const rssSources: RssSource[] = [
    {
      name: "Google News",
      url: `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-IN&gl=IN&ceid=IN:en`,
    },
    {
      name: "Moneycontrol",
      url: `https://www.moneycontrol.com/rss/business.xml`,
    },
    {
      name: "Economic Times",
      url: "https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms",
    },
    {
      name: "Business Standard",
      url: "https://www.business-standard.com/rss/markets-106.rss",
    },
    {
      name: "LiveMint",
      url: "https://www.livemint.com/rss/markets",
    },
  ];

  const rssItems: NewsItem[] = [];
  for (const source of rssSources) {
    try {
      const res = await fetch(source.url, { cache: "no-store" });
      if (!res.ok) continue;
      const xml = await res.text();
      rssItems.push(...parseRss(xml, source.name));
    } catch {
      // skip failed source
    }
  }

  const yahooFallback = await fetchYahooNewsFallback(input.yfSymbol);
  const merged = dedupeNews([...rssItems, ...yahooFallback]);
  const relevant = filterRelevantNews(merged, input.symbol, input.companyName);
  const fresh = filterRecentNews(relevant, MAX_NEWS_AGE_DAYS);
  const fallbackFresh = fresh.length > 0 ? fresh : filterRecentNews(merged, MAX_NEWS_AGE_DAYS);
  return balanceNewsSources(fallbackFresh, MAX_NEWS_ITEMS);
}

async function fetchYahooNewsFallback(yfSymbol: string): Promise<NewsItem[]> {
  try {
    const newsRes = await fetch(
      `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(yfSymbol)}&newsCount=10&quotesCount=0`,
      { cache: "no-store" },
    );
    if (!newsRes.ok) return [];
    const newsJson = (await newsRes.json()) as {
      news?: { title?: string; summary?: string; link?: string; providerPublishTime?: number }[];
    };
    return (newsJson.news ?? [])
      .filter((item) => item.title)
      .map((item) => ({
        title: item.title ?? "",
        summary: item.summary ?? "No summary available.",
        url: item.link ?? `https://finance.yahoo.com/quote/${encodeURIComponent(yfSymbol)}`,
        publishedAt: item.providerPublishTime
          ? new Date(item.providerPublishTime * 1000).toISOString()
          : new Date().toISOString(),
      }));
  } catch {
    return [];
  }
}

function parseRss(xml: string, sourceName: string): NewsItem[] {
  const rssItems = (xml.match(/<item[\s\S]*?<\/item>/gi) ?? []).map((itemXml) =>
    parseFeedNode(itemXml, sourceName),
  );
  const atomEntries = (xml.match(/<entry[\s\S]*?<\/entry>/gi) ?? []).map((entryXml) =>
    parseFeedNode(entryXml, sourceName),
  );
  return [...rssItems, ...atomEntries]
    .filter((x): x is NewsItem => Boolean(x));
}

function parseFeedNode(nodeXml: string, sourceName: string): NewsItem | null {
  const title = decodeXml(extractTag(nodeXml, "title"));
  const description = decodeXml(extractTag(nodeXml, "description") || extractTag(nodeXml, "summary"));
  const directLink = decodeXml(extractTag(nodeXml, "link"));
  const hrefLink = extractHrefLink(nodeXml);
  const link = hrefLink || directLink;
  const pubDate = decodeXml(
    extractTag(nodeXml, "pubDate") || extractTag(nodeXml, "updated") || extractTag(nodeXml, "published"),
  );
  if (!title || !link) return null;
  const isoDate = pubDate ? safeToIso(pubDate) : new Date().toISOString();
  return {
    title: title.includes(" - ") ? title : `${title} - ${sourceName}`,
    summary: description || `News from ${sourceName}`,
    url: link,
    publishedAt: isoDate,
  };
}

function extractHrefLink(xml: string): string {
  const match = xml.match(/<link[^>]*href=["']([^"']+)["'][^>]*>/i);
  return match?.[1] ?? "";
}

function safeToIso(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return new Date().toISOString();
  return parsed.toISOString();
}

function extractTag(xml: string, tag: string): string {
  const regex = new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`, "i");
  const match = xml.match(regex);
  if (!match) return "";
  return match[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, "$1").trim();
}

function decodeXml(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function dedupeNews(items: NewsItem[]): NewsItem[] {
  const seen = new Set<string>();
  const out: NewsItem[] = [];
  for (const item of items) {
    const key = item.url || item.title;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

function filterRecentNews(items: NewsItem[], maxAgeDays: number): NewsItem[] {
  const now = Date.now();
  const maxAgeMs = maxAgeDays * 24 * 60 * 60 * 1000;
  return items.filter((item) => {
    const ts = new Date(item.publishedAt).getTime();
    if (Number.isNaN(ts)) return false;
    return now - ts <= maxAgeMs;
  });
}

function balanceNewsSources(items: NewsItem[], limit: number): NewsItem[] {
  const sorted = [...items].sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
  );
  const picked: NewsItem[] = [];
  const used = new Set<string>();

  const sourceBuckets = new Map<string, NewsItem[]>();
  for (const item of sorted) {
    const source = detectSource(item);
    if (!sourceBuckets.has(source)) sourceBuckets.set(source, []);
    sourceBuckets.get(source)!.push(item);
  }

  const prioritySources = ["moneycontrol", "economictimes", "business-standard", "livemint"];
  for (const source of prioritySources) {
    const first = sourceBuckets.get(source)?.[0];
    if (first && !used.has(first.url) && picked.length < limit) {
      picked.push(first);
      used.add(first.url);
    }
  }

  let googleCount = picked.filter((item) => detectSource(item) === "google").length;
  for (const item of sorted) {
    if (picked.length >= limit) break;
    if (used.has(item.url)) continue;
    const source = detectSource(item);
    if (source === "google" && googleCount >= MAX_GOOGLE_ITEMS) continue;
    picked.push(item);
    used.add(item.url);
    if (source === "google") googleCount += 1;
  }

  return picked;
}

function detectSource(item: NewsItem): string {
  const hay = `${item.url} ${item.title}`.toLowerCase();
  if (hay.includes("news.google.com")) return "google";
  if (hay.includes("moneycontrol.com")) return "moneycontrol";
  if (hay.includes("economictimes.indiatimes.com")) return "economictimes";
  if (hay.includes("business-standard.com")) return "business-standard";
  if (hay.includes("livemint.com")) return "livemint";
  return "other";
}

function filterRelevantNews(news: NewsItem[], symbol: string, companyName: string): NewsItem[] {
  if (news.length === 0) return news;
  const symbolLc = symbol.toLowerCase();
  const companyLc = companyName.toLowerCase();
  const tokens = companyName
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 4)
    .slice(0, 3);

  const ranked = news
    .map((item) => {
      const hay = `${item.title} ${item.summary}`.toLowerCase();
      const symbolHit = hay.includes(symbolLc) ? 3 : 0;
      const exactCompanyHit = hay.includes(companyLc) ? 4 : 0;
      const tokenHits = tokens.reduce((acc, token) => acc + (hay.includes(token) ? 1 : 0), 0);
      const marketContext = hasMarketContext(hay) ? 1 : 0;
      const genericPenalty = isGenericHeadline(hay) ? -2 : 0;
      return { item, score: symbolHit + exactCompanyHit + tokenHits + marketContext + genericPenalty };
    })
    .sort((a, b) => b.score - a.score);

  const filtered = ranked.filter((x) => x.score >= MIN_RELEVANCE_SCORE).map((x) => x.item);
  return (filtered.length > 0 ? filtered : ranked.map((x) => x.item)).slice(0, MAX_NEWS_ITEMS);
}

function hasMarketContext(text: string): boolean {
  const contextTerms = [
    "stock",
    "shares",
    "results",
    "earnings",
    "quarter",
    "q1",
    "q2",
    "q3",
    "q4",
    "nse",
    "bse",
    "target price",
    "brokerage",
    "buy call",
    "sell call",
    "market cap",
  ];
  return contextTerms.some((term) => text.includes(term));
}

function isGenericHeadline(text: string): boolean {
  const genericTerms = [
    "treasury",
    "lgbtq",
    "museum",
    "guinness",
    "golf",
    "scholarship",
    "clinical trials",
    "european",
    "federal reserve",
  ];
  return genericTerms.some((term) => text.includes(term));
}

function computeNewsQuality(
  news: NewsItem[],
  symbol: string,
  companyName: string,
): { score: number; label: "LOW" | "MEDIUM" | "HIGH"; sourceMix: string[] } {
  if (news.length === 0) return { score: 0, label: "LOW", sourceMix: [] };

  const symbolLc = symbol.toLowerCase();
  const companyLc = companyName.toLowerCase();
  const sourceSet = new Set<string>();
  let relevanceHits = 0;
  let contextHits = 0;

  for (const item of news) {
    sourceSet.add(detectSource(item));
    const hay = `${item.title} ${item.summary}`.toLowerCase();
    if (hay.includes(symbolLc) || hay.includes(companyLc)) relevanceHits += 1;
    if (hasMarketContext(hay)) contextHits += 1;
  }

  const diversityScore = Math.min(30, sourceSet.size * 8);
  const relevanceScore = Math.min(40, (relevanceHits / news.length) * 40);
  const contextScore = Math.min(30, (contextHits / news.length) * 30);
  const total = round(diversityScore + relevanceScore + contextScore);

  let label: "LOW" | "MEDIUM" | "HIGH" = "LOW";
  if (total >= 70) label = "HIGH";
  else if (total >= 45) label = "MEDIUM";

  return {
    score: total,
    label,
    sourceMix: Array.from(sourceSet).sort(),
  };
}

function computeMomentumFromPrice(price: number, prevClose: number): number {
  if (!price || !prevClose) return 0;
  const r = (price - prevClose) / prevClose;
  return clamp(r * 100, -3, 3);
}

function buildForecastHorizons(input: {
  currentPrice: number;
  dayMovePct: number;
  combinedSignal: number;
  baseConfidence: number;
  anchorDirection?: "UP" | "DOWN";
}) {
  const schedule = [
    { label: "3D", days: 3, scale: 1.2 },
    { label: "7D", days: 7, scale: 1.8 },
    { label: "14D", days: 14, scale: 2.4 },
    { label: "1M", days: 30, scale: 3.1 },
    { label: "3M", days: 90, scale: 4.8 },
  ];

  const signalAdj = clamp(input.combinedSignal * 0.18, -1.2, 1.2);
  return schedule.map((h, idx) => {
    let movePct = clamp(input.dayMovePct * h.scale + signalAdj, -22, 22);
    if (idx <= 1) {
      movePct = alignMoveToDirection(movePct, input.anchorDirection, idx === 0 ? 0.5 : 0.8);
    }
    const baseTarget = round(input.currentPrice * (1 + movePct / 100));
    const dispersion = Math.max(1.2, Math.abs(movePct) * 0.35 + idx * 0.8);
    const bullTarget = round(input.currentPrice * (1 + (movePct + dispersion) / 100));
    const bearTarget = round(input.currentPrice * (1 + (movePct - dispersion) / 100));
    const confidence = round(
      clamp(input.baseConfidence - idx * 4.5 - Math.max(0, Math.abs(movePct) - 8) * 0.3, 45, 92),
    );
    return {
      label: h.label,
      days: h.days,
      direction: movePct >= 0 ? "UP" : "DOWN",
      targetPrice: baseTarget,
      expectedReturnPct: round(movePct),
      confidence,
      bullTargetPrice: bullTarget,
      baseTargetPrice: baseTarget,
      bearTargetPrice: bearTarget,
    } as const;
  });
}

function alignMoveToDirection(
  movePct: number,
  direction?: "UP" | "DOWN",
  minAbs = 0.4,
): number {
  if (!direction) return movePct;
  const magnitude = Math.max(minAbs, Math.abs(movePct));
  return direction === "UP" ? magnitude : -magnitude;
}

function buildFeatureReasons(input: {
  dayChangePct: number;
  sentimentScore: number;
  trendScore: number;
  qualityLabel: "LOW" | "MEDIUM" | "HIGH";
  peRatio?: number;
  volume?: number;
  avgVolume?: number;
  fiftyTwoWeekHigh?: number;
  fiftyTwoWeekLow?: number;
  currentPrice: number;
}): string[] {
  const reasons: string[] = [];

  if (input.dayChangePct > 1.2) reasons.push("Strong positive daily momentum supports upside continuation.");
  else if (input.dayChangePct < -1.2) reasons.push("Weak daily momentum suggests short-term downside pressure.");

  if (input.sentimentScore > 1) reasons.push("News sentiment is positive across recent coverage.");
  else if (input.sentimentScore < -1) reasons.push("News sentiment is negative and adds risk to upside calls.");

  if (input.trendScore > 1) reasons.push("Trend score indicates improving near-term price structure.");
  else if (input.trendScore < -1) reasons.push("Trend score indicates weakening near-term price structure.");

  if (input.volume && input.avgVolume && input.volume > input.avgVolume * 1.2) {
    reasons.push("Volume is above average, increasing conviction in current move.");
  }

  if (input.peRatio && input.peRatio > 35) reasons.push("Elevated valuation (high P/E) may cap aggressive upside.");

  if (input.fiftyTwoWeekHigh && input.currentPrice > input.fiftyTwoWeekHigh * 0.95) {
    reasons.push("Price is close to 52-week high; resistance zone may appear.");
  }
  if (input.fiftyTwoWeekLow && input.currentPrice < input.fiftyTwoWeekLow * 1.08) {
    reasons.push("Price is near 52-week low; rebound possibility exists but risk remains high.");
  }

  if (input.qualityLabel === "LOW") reasons.push("News quality is low; confidence is discounted.");
  if (reasons.length === 0) reasons.push("Signals are mixed; rely on position sizing and risk controls.");

  return reasons.slice(0, 5);
}

function deriveInvestmentView(
  horizons: Array<{ expectedReturnPct: number; confidence: number }>,
  qualityLabel: "LOW" | "MEDIUM" | "HIGH",
): "BUY_BIAS" | "HOLD_WAIT" | "CAUTION" {
  const short = horizons[1]?.expectedReturnPct ?? 0; // 7D
  const medium = horizons[3]?.expectedReturnPct ?? 0; // 1M
  const conf = horizons[1]?.confidence ?? 50;

  if (qualityLabel !== "LOW" && short > 1.2 && medium > 2 && conf >= 60) return "BUY_BIAS";
  if (short < -1.2 || medium < -2 || (qualityLabel === "LOW" && conf < 58)) return "CAUTION";
  return "HOLD_WAIT";
}

function deriveRiskLevel(input: {
  confidence: number;
  newsQualityLabel: "LOW" | "MEDIUM" | "HIGH";
  dayChangePct: number;
  combinedSignal: number;
}): "LOW" | "MEDIUM" | "HIGH" {
  const volatility = Math.abs(input.dayChangePct);
  const signalVol = Math.abs(input.combinedSignal);

  if (input.newsQualityLabel === "LOW" || volatility > 3 || signalVol > 5) return "HIGH";
  if (input.confidence >= 68 && input.newsQualityLabel === "HIGH" && volatility < 1.5) return "LOW";
  return "MEDIUM";
}

function round(n: number) {
  return Number(n.toFixed(2));
}

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}

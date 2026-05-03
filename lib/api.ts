import type {
  IndianStockInsights,
  IndianStockLite,
  ModelPerformance,
  NewsItem,
  NotificationRecord,
  PredictionRecord,
  WatchlistRow,
} from "@/lib/types";

export async function fetchPredictions(symbol?: string): Promise<PredictionRecord[]> {
  const query = new URLSearchParams();
  if (symbol) query.set("symbol", symbol);
  const res = await fetch(`/api/stock?${query.toString()}`, { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to fetch predictions");
  return (await res.json()) as PredictionRecord[];
}

export async function predictAndStore(symbol: string): Promise<PredictionRecord> {
  const res = await fetch("/api/predict", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ symbol }),
  });
  if (!res.ok) {
    const payload = await res.json().catch(() => ({ error: "Prediction failed" }));
    throw new Error(payload.error ?? "Prediction failed");
  }
  return (await res.json()) as PredictionRecord;
}

export async function fetchNotifications(): Promise<NotificationRecord[]> {
  const res = await fetch("/api/notifications", { cache: "no-store", credentials: "include" });
  if (!res.ok) throw new Error("Failed to fetch notifications");
  return (await res.json()) as NotificationRecord[];
}

export async function fetchWatchlist(): Promise<WatchlistRow[]> {
  const res = await fetch("/api/watchlist", { cache: "no-store", credentials: "include" });
  if (!res.ok) {
    const payload = await res.json().catch(() => ({}));
    throw new Error((payload as { error?: string }).error ?? "Failed to fetch watchlist");
  }
  return (await res.json()) as WatchlistRow[];
}

export async function addWatchlistSymbol(symbol: string): Promise<WatchlistRow> {
  const res = await fetch("/api/watchlist", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ symbol }),
  });
  if (!res.ok) {
    const payload = await res.json().catch(() => ({}));
    throw new Error((payload as { error?: string }).error ?? "Failed to add to watchlist");
  }
  return (await res.json()) as WatchlistRow;
}

export async function removeWatchlistSymbol(symbol: string): Promise<void> {
  const res = await fetch(`/api/watchlist?symbol=${encodeURIComponent(symbol)}`, {
    method: "DELETE",
    credentials: "include",
  });
  if (!res.ok) {
    const payload = await res.json().catch(() => ({}));
    throw new Error((payload as { error?: string }).error ?? "Failed to remove from watchlist");
  }
}

export async function markNotificationRead(id: number): Promise<void> {
  const res = await fetch(`/api/notifications?id=${id}`, { method: "PATCH", credentials: "include" });
  if (!res.ok) throw new Error("Failed to mark notification as read");
}

export async function fetchNews(symbol: string): Promise<NewsItem[]> {
  const res = await fetch(`/api/news?symbol=${encodeURIComponent(symbol)}`, { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to fetch news");
  return (await res.json()) as NewsItem[];
}

export async function searchIndianStocks(query: string, limit = 8): Promise<IndianStockLite[]> {
  const res = await fetch(
    `/api/indian-stocks?q=${encodeURIComponent(query)}&limit=${encodeURIComponent(String(limit))}&exchange=ALL`,
    { cache: "no-store" },
  );
  if (!res.ok) throw new Error("Failed to search Indian stocks");
  return (await res.json()) as IndianStockLite[];
}

export async function fetchIndianStockInsights(symbol: string): Promise<IndianStockInsights> {
  const res = await fetch(`/api/indian-stock-insights?symbol=${encodeURIComponent(symbol)}`, {
    cache: "no-store",
  });
  if (!res.ok) {
    const payload = await res.json().catch(() => ({ error: "Failed to fetch stock insights" }));
    throw new Error(payload.error ?? "Failed to fetch stock insights");
  }
  return (await res.json()) as IndianStockInsights;
}

export async function fetchModelPerformance(refresh = false): Promise<ModelPerformance> {
  const res = await fetch(`/api/model-performance${refresh ? "?refresh=true" : ""}`, {
    cache: "no-store",
  });
  if (!res.ok) throw new Error("Failed to fetch model performance");
  return (await res.json()) as ModelPerformance;
}

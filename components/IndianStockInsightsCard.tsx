import type { IndianStockInsights } from "@/lib/types";

type Props = {
  insights?: IndianStockInsights;
  isLoading: boolean;
  error?: string;
};

const formatValue = (value: string | number | undefined) => {
  if (value === undefined || value === null || value === "") return "-";
  if (typeof value === "number") return Number.isFinite(value) ? value.toLocaleString("en-IN") : "-";
  return value;
};

const Metric = ({ label, value }: { label: string; value: string | number | undefined }) => (
  <div className="rounded-xl border border-zinc-100 bg-white/82 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/70">
    <p className="text-[11px] font-bold uppercase text-zinc-500 dark:text-zinc-400">{label}</p>
    <p className="mt-1 truncate text-base font-bold text-zinc-900 dark:text-zinc-50">{formatValue(value)}</p>
  </div>
);

export default function IndianStockInsightsCard({ insights, isLoading, error }: Props) {
  if (isLoading) {
    return (
      <div className="surface-card rounded-2xl p-5">
        <div className="skeleton-line w-24" />
        <div className="mt-3 skeleton-line h-6 w-52" />
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 10 }).map((_, index) => (
            <div key={index} className="rounded-xl border border-zinc-100 bg-white/70 p-3 dark:border-zinc-800 dark:bg-zinc-900/60">
              <div className="skeleton-line w-20" />
              <div className="mt-3 skeleton-line h-5 w-28" />
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (error) return <div className="rounded-2xl border border-red-300 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">{error}</div>;
  if (!insights) return <div className="surface-card rounded-2xl p-5 dark:text-zinc-200">No stock insights.</div>;

  const isUp = insights.nextDayDirection === "UP";
  const qualityColor =
    insights.newsQualityLabel === "HIGH"
      ? "text-emerald-700 dark:text-emerald-300"
      : insights.newsQualityLabel === "MEDIUM"
        ? "text-amber-700 dark:text-amber-300"
        : "text-rose-700 dark:text-rose-300";
  const riskColor =
    insights.riskLevel === "LOW"
      ? "text-emerald-700 dark:text-emerald-300"
      : insights.riskLevel === "MEDIUM"
        ? "text-amber-700 dark:text-amber-300"
        : "text-rose-700 dark:text-rose-300";
  return (
    <div className="surface-card rounded-2xl p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs uppercase tracking-wide text-zinc-500 dark:text-zinc-400">{insights.exchange}</p>
          <h3 className="text-2xl font-bold text-zinc-950 dark:text-zinc-50">{insights.symbol}</h3>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">{insights.companyName}</p>
        </div>
        <span className="w-fit rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-semibold text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
          {insights.yfSymbol}
        </span>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Metric label="Price" value={insights.currentPrice > 0 ? `${insights.currency} ${formatValue(insights.currentPrice)}` : "Unavailable"} />
        <Metric label="Day Change" value={`${formatValue(insights.dayChangePercent)}%`} />
        <Metric label="Open" value={insights.open} />
        <Metric label="Prev Close" value={insights.previousClose} />
        <Metric label="Volume" value={insights.volume} />
        <Metric label="Day High" value={insights.dayHigh} />
        <Metric label="Day Low" value={insights.dayLow} />
        <Metric label="52W High" value={insights.fiftyTwoWeekHigh} />
        <Metric label="52W Low" value={insights.fiftyTwoWeekLow} />
        <Metric label="Avg Vol" value={insights.avgVolume} />
      </div>

      <div className="mt-4 rounded-2xl border border-zinc-200 bg-gradient-to-br from-zinc-50 to-white p-4 dark:border-zinc-700 dark:from-zinc-900 dark:to-zinc-800">
        <p className={`text-base font-bold ${isUp ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}`}>
          Next-day prediction: {insights.nextDayDirection} ({insights.confidence}% confidence)
        </p>
        <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-200">Target: {insights.currency} {insights.nextDayTarget}</p>
        <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-200">
          1-week outlook: {insights.weekDirection} toward {insights.currency} {insights.weekTarget}
        </p>
      </div>

      <div className="mt-4 grid gap-x-8 gap-y-2 text-sm leading-6 text-zinc-700 dark:text-zinc-300 md:grid-cols-2">
        <p><span className="text-zinc-500 dark:text-zinc-400">Sector:</span> {insights.sector ?? "-"}</p>
        <p><span className="text-zinc-500 dark:text-zinc-400">Industry:</span> {insights.industry ?? "-"}</p>
        <p><span className="text-zinc-500 dark:text-zinc-400">Market Cap:</span> {formatValue(insights.marketCap)}</p>
        <p><span className="text-zinc-500 dark:text-zinc-400">P/E:</span> {insights.peRatio ?? "-"}</p>
        <p><span className="text-zinc-500 dark:text-zinc-400">EPS:</span> {insights.eps ?? "-"}</p>
        <p><span className="text-zinc-500 dark:text-zinc-400">Beta:</span> {insights.beta ?? "-"}</p>
        <p><span className="text-zinc-500 dark:text-zinc-400">Dividend Yield:</span> {insights.dividendYield ?? "-"}</p>
        <p><span className="text-zinc-500 dark:text-zinc-400">ISIN:</span> {insights.isinNumber ?? "-"}</p>
        <p><span className="text-zinc-500 dark:text-zinc-400">Listing Date:</span> {insights.listingDate ?? "-"}</p>
        <p><span className="text-zinc-500 dark:text-zinc-400">Face Value:</span> {insights.faceValue ?? "-"}</p>
        <p><span className="text-zinc-500 dark:text-zinc-400">Paid-up Value:</span> {insights.paidUpValue ?? "-"}</p>
        <p><span className="text-zinc-500 dark:text-zinc-400">Market Lot:</span> {insights.marketLot ?? "-"}</p>
        <p>
          <span className="text-zinc-500 dark:text-zinc-400">Website:</span>{" "}
          {insights.website ? (
            <a className="text-blue-600 hover:underline dark:text-blue-400" href={insights.website} target="_blank" rel="noreferrer">
              Open
            </a>
          ) : "-"}
        </p>
      </div>
      <div className="mt-4 rounded-2xl border border-zinc-200 bg-zinc-50/90 p-4 text-sm leading-6 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800/70 dark:text-zinc-200">
        <p>
          <span className="text-zinc-500 dark:text-zinc-400">Signal Breakdown:</span>{" "}
          News {insights.newsSentimentScore ?? 0}, Trend {insights.trendScore ?? 0}, Combined{" "}
          {insights.combinedSignal ?? 0}
        </p>
        <p className="mt-1">
          <span className="text-zinc-500 dark:text-zinc-400">News Quality:</span>{" "}
          <span className={qualityColor}>
            {insights.newsQualityLabel ?? "LOW"} ({insights.newsQualityScore ?? 0}/100)
          </span>
        </p>
        {insights.newsSourceMix && insights.newsSourceMix.length > 0 && (
          <p className="mt-1">
            <span className="text-zinc-500 dark:text-zinc-400">Sources:</span>{" "}
            {insights.newsSourceMix.join(", ")}
          </p>
        )}
      </div>
      {insights.investmentView && (
        <div className="mt-3 rounded-2xl border border-zinc-200 bg-zinc-50/90 p-4 text-sm leading-6 dark:border-zinc-700 dark:bg-zinc-800/70">
          <p className="font-bold text-zinc-800 dark:text-zinc-100">Investment View: {insights.investmentView}</p>
          <p className="mt-1">
            <span className="text-zinc-500 dark:text-zinc-400">Risk Meter:</span>{" "}
            <span className={riskColor}>{insights.riskLevel ?? "MEDIUM"}</span>
          </p>
        </div>
      )}
      {insights.horizons && insights.horizons.length > 0 && (
        <div className="mt-4 rounded-2xl border border-zinc-200 p-4 dark:border-zinc-700">
          <p className="mb-3 text-sm font-bold text-zinc-800 dark:text-zinc-100">Future Price Outlook</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {insights.horizons.map((h) => (
              <div key={h.label} className="rounded-xl border border-zinc-200 bg-zinc-50/95 p-3.5 text-sm leading-5 dark:border-zinc-700 dark:bg-zinc-800/70">
                <p className="font-bold text-zinc-900 dark:text-zinc-100">{h.label}</p>
                <p className={`font-bold ${h.direction === "UP" ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}`}>
                  {h.direction} {h.expectedReturnPct}%
                </p>
                <p className="text-zinc-600 dark:text-zinc-300">Target: {insights.currency} {h.targetPrice}</p>
                <p className="text-zinc-500 dark:text-zinc-400">
                  Bull/Base/Bear: {h.bullTargetPrice} / {h.baseTargetPrice} / {h.bearTargetPrice}
                </p>
                <p className="text-zinc-500 dark:text-zinc-400">Conf: {h.confidence}%</p>
              </div>
            ))}
          </div>
        </div>
      )}
      {insights.featureReasons && insights.featureReasons.length > 0 && (
        <div className="mt-4 rounded-2xl border border-zinc-200 p-4 dark:border-zinc-700">
          <p className="mb-2 text-sm font-bold text-zinc-800 dark:text-zinc-100">Why This Prediction</p>
          <ul className="list-disc space-y-1 pl-4 text-sm leading-6 text-zinc-700 dark:text-zinc-300">
            {insights.featureReasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </div>
      )}
      {insights.summary && (
        <p className="mt-3 line-clamp-3 text-xs text-zinc-600 dark:text-zinc-300">{insights.summary}</p>
      )}
    </div>
  );
}

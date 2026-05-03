import type { ModelPerformance } from "@/lib/types";

type Props = {
  performance?: ModelPerformance;
  isLoading: boolean;
  error?: string;
};

export default function ModelPerformanceCard({ performance, isLoading, error }: Props) {
  if (isLoading) {
    return (
      <div className="surface-card rounded-2xl p-5">
        <div className="skeleton-line w-44" />
        <div className="mt-2 skeleton-line w-64" />
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="rounded-xl border border-zinc-200 bg-zinc-50/90 p-3 dark:border-zinc-700 dark:bg-zinc-800/70">
              <div className="skeleton-line w-10" />
              <div className="mt-4 skeleton-line w-full" />
              <div className="mt-3 skeleton-line w-24" />
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (error) return <div className="rounded-2xl border border-red-300 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">{error}</div>;
  if (!performance) return null;

  return (
    <div className="surface-card rounded-2xl p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-black text-zinc-900 dark:text-zinc-100">Model Performance</h3>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">Realized outcomes across forecast horizons</p>
        </div>
        <span className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-semibold text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
          {performance.totalOutcomes} tracked
        </span>
      </div>
      {performance.totalOutcomes === 0 && (
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
          Stored forecasts are scored only after they age past each horizon (shortest is{" "}
          <strong className="font-semibold text-zinc-700 dark:text-zinc-200">3 days</strong>), using Yahoo
          closes vs the price at prediction time. Until then the tracked count stays zero—keep predicting,
          and ensure each symbol resolves to a Yahoo ticker (Indian master data or an NSE-style suffix).
        </p>
      )}
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {performance.metrics.map((m) => (
          <div key={m.horizonDays} className="rounded-xl border border-zinc-200 bg-zinc-50/95 p-3.5 text-sm dark:border-zinc-700 dark:bg-zinc-800/70">
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold text-zinc-800 dark:text-zinc-100">{m.horizonDays}D</p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">N={m.total}</p>
            </div>
            <p className="mt-2 text-zinc-600 dark:text-zinc-300">Hit rate: <span className="font-semibold text-zinc-800 dark:text-zinc-100">{m.hitRate}%</span></p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-700">
              <div className="h-full rounded-full bg-indigo-500" style={{ width: `${Math.max(0, Math.min(100, m.hitRate))}%` }} />
            </div>
            <p className="mt-2 text-zinc-600 dark:text-zinc-300">Avg return: {m.avgReturn}%</p>
          </div>
        ))}
      </div>
    </div>
  );
}

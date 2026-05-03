import type { PredictionRecord } from "@/lib/types";

type Props = {
  prediction: PredictionRecord | null;
  isLoading: boolean;
  error?: string;
};

export default function PredictionCard({ prediction, isLoading, error }: Props) {
  if (isLoading) {
    return (
      <div className="surface-card h-full min-h-[240px] rounded-2xl p-5">
        <div className="flex justify-between">
          <div className="skeleton-line w-24" />
          <div className="skeleton-line w-20" />
        </div>
        <div className="mt-8 skeleton-line h-10 w-28" />
        <div className="mt-8 skeleton-line w-full" />
        <div className="mt-5 skeleton-line w-3/4" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-300 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
        {error}
      </div>
    );
  }

  if (!prediction) {
    return (
      <div className="surface-card h-full min-h-[240px] rounded-2xl p-5 text-zinc-600 dark:text-zinc-300">
        <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">Prediction</p>
        <p className="mt-3 text-sm">Run a forecast to see direction and confidence here.</p>
      </div>
    );
  }

  const isUp = prediction.prediction === "UP";
  const confidence = Math.max(0, Math.min(100, prediction.confidence));
  return (
    <div className="surface-card h-full min-h-[240px] overflow-hidden rounded-2xl p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs font-bold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">{prediction.symbol}</div>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">Latest model call</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${isUp ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" : "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"}`}>
          {isUp ? "Bullish" : "Bearish"}
        </span>
      </div>
      <div className={`mt-4 text-5xl font-black tracking-tight ${isUp ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
        {prediction.prediction}
      </div>
      <div className="mt-4">
        <div className="mb-2 flex items-center justify-between text-sm font-bold text-zinc-600 dark:text-zinc-300">
          <span>Confidence</span>
          <span>{prediction.confidence.toFixed(2)}%</span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
          <div
            className={`h-full rounded-full ${isUp ? "bg-emerald-500" : "bg-rose-500"}`}
            style={{ width: `${confidence}%` }}
          />
        </div>
      </div>
      <p className="mt-4 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
        Latest model output based on current market momentum and recent data.
      </p>
    </div>
  );
}

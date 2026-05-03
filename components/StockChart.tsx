import type { PredictionRecord } from "@/lib/types";

type Props = {
  points: PredictionRecord[];
  isLoading: boolean;
};

export default function StockChart({ points, isLoading }: Props) {
  if (isLoading) {
    return (
      <div className="surface-card h-full min-h-[284px] rounded-2xl p-5">
        <div className="skeleton-line w-40" />
        <div className="mt-2 skeleton-line w-56" />
        <div className="mt-8 space-y-6">
          <div className="skeleton-line w-full" />
          <div className="skeleton-line w-11/12" />
          <div className="skeleton-line w-10/12" />
        </div>
      </div>
    );
  }

  const last10 = points
    .slice(0, 10)
    .reverse()
    .map((point) => ({
      ...point,
      confidenceValue: Number.isFinite(Number(point.confidence)) ? Number(point.confidence) : 0,
    }));
  const hasValidConfidence = last10.some((point) => point.confidenceValue > 0);

  const chartWidth = 720;
  const chartHeight = 260;
  const paddingX = 44;
  const paddingY = 34;
  const bottomPadding = 42;
  const drawableW = chartWidth - paddingX * 2;
  const drawableH = chartHeight - paddingY - bottomPadding;
  const values = last10.map((p) => Math.max(0, Math.min(100, p.confidenceValue)));
  const rawMin = Math.min(...(values.length ? values : [0]));
  const rawMax = Math.max(...(values.length ? values : [100]));
  const minV = Math.max(0, rawMin - 6);
  const maxV = Math.min(100, rawMax + 6);
  const range = Math.max(1, maxV - minV);
  const getX = (i: number) =>
    paddingX + (values.length <= 1 ? drawableW / 2 : (i / (values.length - 1)) * drawableW);
  const getY = (v: number) => paddingY + ((maxV - v) / range) * drawableH;
  const polylinePoints = values.map((v, i) => `${getX(i)},${getY(v)}`).join(" ");
  const areaPath =
    values.length > 0
      ? `M ${getX(0)} ${chartHeight - bottomPadding} L ${values
          .map((v, i) => `${getX(i)} ${getY(v)}`)
          .join(" L ")} L ${getX(values.length - 1)} ${chartHeight - bottomPadding} Z`
      : "";
  const yTicks = Array.from(new Set([minV, Math.round((minV + maxV) / 2), maxV]));
  const tickY = (tick: number) => paddingY + ((maxV - tick) / range) * drawableH;
  const latestPoint = last10[last10.length - 1];
  const hasTrend = values.length > 1;

  return (
    <div className="surface-card h-full min-h-[284px] rounded-2xl p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">Confidence Trend</h3>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">Recent predictions, newest on the right</p>
        </div>
        {latestPoint && (
          <span className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-semibold text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
            Latest {Math.round(latestPoint.confidenceValue)}%
          </span>
        )}
      </div>
      <div className="mt-3 min-h-[208px]">
        {last10.length === 0 && <p className="rounded-xl bg-zinc-50 p-4 text-sm text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">No chart data yet.</p>}
        {last10.length > 0 && !hasValidConfidence && (
          <p className="rounded-xl bg-zinc-50 p-4 text-sm text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">Confidence values are unavailable for recent rows.</p>
        )}
        {hasValidConfidence && (
          <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="h-[218px] w-full overflow-visible">
            <defs>
              <linearGradient id="confidenceArea" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="rgb(99 102 241)" stopOpacity="0.26" />
                <stop offset="100%" stopColor="rgb(20 184 166)" stopOpacity="0.04" />
              </linearGradient>
            </defs>
            <rect
              x={paddingX}
              y={paddingY}
              width={drawableW}
              height={drawableH}
              className="fill-white/60 dark:fill-zinc-950/40"
              rx="14"
            />
            {yTicks.map((tick) => (
              <g key={tick}>
                <line
                  x1={paddingX}
                  y1={tickY(tick)}
                  x2={chartWidth - paddingX}
                  y2={tickY(tick)}
                  className="stroke-zinc-200 dark:stroke-zinc-700"
                  strokeDasharray="4 4"
                  strokeWidth="1.2"
                />
                <text
                  x={paddingX - 10}
                  y={tickY(tick) + 3}
                  textAnchor="end"
                  className="fill-zinc-500 text-[11px] font-medium dark:fill-zinc-400"
                >
                  {Math.round(tick)}%
                </text>
              </g>
            ))}
            {values.map((v, i) => {
              const x = getX(i);
              const y = getY(v);
              const barW = hasTrend ? Math.max(12, Math.min(54, drawableW / Math.max(values.length, 1) - 10)) : 18;
              return (
                <rect
                  key={`bar-${last10[i].id}-${i}`}
                  x={x - barW / 2}
                  y={y}
                  width={barW}
                  height={chartHeight - bottomPadding - y}
                  className="fill-indigo-200/50 dark:fill-indigo-500/20"
                  rx="8"
                />
              );
            })}
            <line
              x1={paddingX}
              y1={chartHeight - bottomPadding}
              x2={chartWidth - paddingX}
              y2={chartHeight - bottomPadding}
              className="stroke-zinc-300 dark:stroke-zinc-600"
              strokeWidth="1.5"
            />
            {hasTrend && <path d={areaPath} fill="url(#confidenceArea)" />}
            {hasTrend && (
              <polyline
                points={polylinePoints}
                fill="none"
                className="stroke-indigo-600 dark:stroke-indigo-300"
                strokeWidth="5"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}
            {values.map((v, i) => (
              <g key={`${last10[i].id}-${i}`}>
                <circle
                  cx={getX(i)}
                  cy={getY(v)}
                  r="7"
                  className="fill-white dark:fill-zinc-950"
                />
                <circle
                  cx={getX(i)}
                  cy={getY(v)}
                  r="5"
                  className={last10[i].prediction === "UP" ? "fill-emerald-500" : "fill-rose-500"}
                />
                <text
                  x={getX(i)}
                  y={chartHeight - 14}
                  textAnchor="middle"
                  className="fill-zinc-600 text-[11px] font-semibold dark:fill-zinc-300"
                >
                  {Math.round(v)}%
                </text>
              </g>
            ))}
          </svg>
        )}
      </div>
    </div>
  );
}

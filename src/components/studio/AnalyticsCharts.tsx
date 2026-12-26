import type { AnalyticsBucket, AnalyticsDailyPoint } from '../../lib/studioApiClient';

export interface DailyTrafficChartProps {
  points: readonly AnalyticsDailyPoint[];
}

export interface RankedBreakdownBarsProps {
  title: string;
  items: readonly AnalyticsBucket[];
  accentVar?: string;
  emptyMessage?: string;
}

const SERIES_META = [
  { key: 'views', label: 'Views', colorVar: 'var(--mc-torch)' },
  { key: 'clicks', label: 'Clicks', colorVar: 'var(--mc-emerald)' },
  { key: 'shortlinkHits', label: 'Shortlinks', colorVar: 'var(--mc-diamond)' },
  { key: 'vaultViews', label: 'Vault', colorVar: 'var(--mc-portal)' },
] as const;

const CHART_WIDTH = 640;
const CHART_HEIGHT = 180;
const PAD_LEFT = 36;
const PAD_RIGHT = 12;
const PAD_TOP = 14;
const PAD_BOTTOM = 28;
const MIN_GROUP_WIDTH = 14;
const PLOT_HEIGHT = CHART_HEIGHT - PAD_TOP - PAD_BOTTOM;

function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-');
  return parts.length === 3 ? `${parts[1]}/${parts[2]}` : isoDate;
}

export function DailyTrafficChart({ points }: DailyTrafficChartProps) {
  if (points.length === 0) {
    return (
      <div className="p-4 rounded-[var(--radius-voxel)] border border-dashed border-[var(--chalk-line)] bg-[var(--chalk-card)] text-xs text-[var(--chalk-faint)]">
        No daily traffic recorded for this range yet.
      </div>
    );
  }

  const totals = points.reduce(
    (acc, pt) => ({
      views: acc.views + pt.views,
      clicks: acc.clicks + pt.clicks,
      shortlinkHits: acc.shortlinkHits + pt.shortlinkHits,
      vaultViews: acc.vaultViews + pt.vaultViews,
    }),
    { views: 0, clicks: 0, shortlinkHits: 0, vaultViews: 0 },
  );

  const maxVal = Math.max(
    1,
    ...points.flatMap((pt) => [pt.views, pt.clicks, pt.shortlinkHits, pt.vaultViews]),
  );

  const chartWidth = Math.max(CHART_WIDTH, PAD_LEFT + PAD_RIGHT + points.length * MIN_GROUP_WIDTH);
  const plotWidth = chartWidth - PAD_LEFT - PAD_RIGHT;
  const groupWidth = plotWidth / points.length;
  const barGap = points.length > 45 ? 1 : 2;
  const barWidth = Math.max(2, Math.min(18, (groupWidth * 0.8 - barGap * 3) / 4));
  const clusterWidth = barWidth * 4 + barGap * 3;
  const maxDateLabels = Math.max(8, Math.floor(plotWidth / 56));
  const labelStride = Math.max(1, Math.ceil(points.length / maxDateLabels));

  return (
    <div className="flex flex-col gap-3 p-3.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-card)] border-[1.5px] border-[var(--chalk-line)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="m-0 mc-display text-lg text-[var(--chalk-white)]">Daily Traffic Trend</h4>
        <p className="m-0 mc-mono mc-tabular text-xs text-[var(--chalk-dust)]">
          {totals.views} views · {totals.clicks} clicks · {points.length} {points.length === 1 ? 'day' : 'days'}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--chalk-dust)]">
        {SERIES_META.map((series) => (
          <span key={series.key} className="inline-flex items-center gap-1.5 mc-tabular">
            <span
              aria-hidden="true"
              className="inline-block w-2.5 h-2.5 rounded-[2px] border border-[var(--chalk-shadow-hard)]"
              style={{ backgroundColor: series.colorVar }}
            />
            <span>{series.label}:</span>
            <strong className="mc-mono text-[var(--chalk-white)]">{totals[series.key]}</strong>
          </span>
        ))}
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          role="img"
          aria-label={`Daily traffic chart: ${totals.views} views, ${totals.clicks} clicks, ${totals.shortlinkHits} shortlink hits, and ${totals.vaultViews} vault views across ${points.length} days`}
          viewBox={`0 0 ${chartWidth} ${CHART_HEIGHT}`}
          style={{ minWidth: `${chartWidth}px` }}
          className="w-full h-auto block"
        >
          <line
            x1={PAD_LEFT}
            y1={PAD_TOP}
            x2={PAD_LEFT}
            y2={PAD_TOP + PLOT_HEIGHT}
            stroke="var(--chalk-line)"
            strokeWidth={1}
          />
          <line
            x1={PAD_LEFT}
            y1={PAD_TOP + PLOT_HEIGHT}
            x2={PAD_LEFT + plotWidth}
            y2={PAD_TOP + PLOT_HEIGHT}
            stroke="var(--chalk-line)"
            strokeWidth={1}
          />
          <text
            x={PAD_LEFT - 6}
            y={PAD_TOP + 6}
            textAnchor="end"
            fill="var(--chalk-faint)"
            fontSize="10"
            className="mc-mono mc-tabular"
          >
            {maxVal}
          </text>
          <text
            x={PAD_LEFT - 6}
            y={PAD_TOP + PLOT_HEIGHT}
            textAnchor="end"
            fill="var(--chalk-faint)"
            fontSize="10"
            className="mc-mono mc-tabular"
          >
            0
          </text>

          {points.map((pt, dayIndex) => {
            const groupStart = PAD_LEFT + dayIndex * groupWidth + (groupWidth - clusterWidth) / 2;
            const showDate = dayIndex % labelStride === 0 || dayIndex === points.length - 1;
            return (
              <g key={pt.date}>
                {SERIES_META.map((series, sIndex) => {
                  const val = pt[series.key];
                  const barHeight = val > 0 ? Math.max(2, (val / maxVal) * PLOT_HEIGHT) : 0;
                  const x = groupStart + sIndex * (barWidth + barGap);
                  const y = PAD_TOP + PLOT_HEIGHT - barHeight;
                  return (
                    <rect
                      key={`${pt.date}-${series.key}`}
                      x={x}
                      y={y}
                      width={barWidth}
                      height={barHeight}
                      rx={1}
                      fill={series.colorVar}
                    >
                      <title>{`${pt.date} · ${series.label}: ${val}`}</title>
                    </rect>
                  );
                })}
                {showDate && (
                  <text
                    x={PAD_LEFT + dayIndex * groupWidth + groupWidth / 2}
                    y={CHART_HEIGHT - 8}
                    textAnchor="middle"
                    fill="var(--chalk-faint)"
                    fontSize="10"
                    className="mc-mono mc-tabular"
                  >
                    {formatShortDate(pt.date)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export function RankedBreakdownBars({
  title,
  items,
  accentVar = 'var(--mc-torch)',
  emptyMessage = 'No data in this range.',
}: RankedBreakdownBarsProps) {
  const maxCount = Math.max(1, ...items.map((item) => item.count));
  const totalCount = items.reduce((sum, item) => sum + item.count, 0);

  return (
    <section className="p-3.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-card)] border-[1.5px] border-[var(--chalk-line)] flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <h4 className="m-0 mc-display text-lg text-[var(--chalk-white)]">{title}</h4>
        <span className="mc-mono mc-tabular text-xs text-[var(--chalk-faint)]">
          {totalCount} total
        </span>
      </div>

      {items.length === 0 ? (
        <p className="m-0 text-xs text-[var(--chalk-faint)]">{emptyMessage}</p>
      ) : (
        <ul className="m-0 p-0 list-none flex flex-col gap-2">
          {items.map((item) => {
            const widthPct = item.count > 0 ? Math.max(4, Math.round((item.count / maxCount) * 100)) : 0;
            const sharePct = totalCount > 0 ? Math.round((item.count / totalCount) * 100) : 0;
            return (
              <li key={item.key} className="flex flex-col gap-1">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="font-medium text-[var(--chalk-white)] truncate">{item.key}</span>
                  <span className="mc-mono mc-tabular text-[var(--chalk-dust)] shrink-0">
                    {item.count} ({sharePct}%)
                  </span>
                </div>
                <div
                  aria-hidden="true"
                  className="h-2.5 w-full rounded-[2px] bg-[var(--chalk-board)] border border-[var(--chalk-line)] overflow-hidden"
                >
                  <div
                    className="h-full"
                    style={{ width: `${widthPct}%`, backgroundColor: accentVar }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

import { formatEur } from "@/lib/format";

/**
 * Plain SVG charts (no chart library, per the house rules).
 * Bars grow in with a CSS animation that respects "reduce motion".
 */

type Series = { label: string; color: string; values: number[] };

const W = 640;
const H = 220;
const PAD = { top: 12, right: 8, bottom: 24, left: 52 };

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const exp = Math.pow(10, Math.floor(Math.log10(v)));
  const f = v / exp;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * exp;
}

function Legend({ series }: { series: Series[] }) {
  return (
    <div className="mb-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
      {series.map((s) => (
        <span key={s.label} className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-sm" style={{ background: s.color }} />
          {s.label}
        </span>
      ))}
    </div>
  );
}

/** Grouped bars per label; handles negative values with a zero line. */
export function BarChart({ labels, series, title }: { labels: string[]; series: Series[]; title: string }) {
  const all = series.flatMap((s) => s.values);
  const max = niceMax(Math.max(0, ...all));
  const minRaw = Math.min(0, ...all);
  const min = minRaw < 0 ? -niceMax(-minRaw) : 0;
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const y = (v: number) => PAD.top + ((max - v) / (max - min)) * innerH;
  const groupW = innerW / Math.max(1, labels.length);
  const barW = Math.max(2, Math.min(18, (groupW * 0.7) / series.length));
  const ticks = [max, (max + min) / 2, min].filter((v, i, a) => a.indexOf(v) === i);

  return (
    <figure>
      <Legend series={series} />
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={title}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--border)" />
            <text x={PAD.left - 6} y={y(t) + 3} textAnchor="end" className="fill-[var(--subtle)] font-mono text-[10px]">
              {formatEur(t)}
            </text>
          </g>
        ))}
        {min < 0 && <line x1={PAD.left} x2={W - PAD.right} y1={y(0)} y2={y(0)} stroke="var(--border-strong)" />}
        {labels.map((label, i) => {
          const gx = PAD.left + i * groupW + (groupW - barW * series.length) / 2;
          return (
            <g key={label}>
              {series.map((s, j) => {
                const v = s.values[i] ?? 0;
                const top = y(Math.max(v, 0));
                const h = Math.abs(y(v) - y(0));
                return (
                  <rect
                    key={s.label}
                    x={gx + j * barW}
                    y={top}
                    width={barW - 1}
                    height={Math.max(h, v === 0 ? 0 : 1)}
                    rx={1.5}
                    fill={s.color}
                    className="chart-grow"
                    style={{ transformOrigin: `0 ${y(0)}px`, animationDelay: `${i * 25}ms` }}
                  >
                    <title>{`${label} · ${s.label}: ${formatEur(v)}`}</title>
                  </rect>
                );
              })}
              {(labels.length <= 14 || i % Math.ceil(labels.length / 12) === 0) && (
                <text x={PAD.left + i * groupW + groupW / 2} y={H - 6} textAnchor="middle" className="fill-[var(--subtle)] text-[10px]">
                  {label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

/** One or more lines over the same labels. */
export function LineChart({ labels, series, title }: { labels: string[]; series: Series[]; title: string }) {
  const all = series.flatMap((s) => s.values);
  const max = niceMax(Math.max(0, ...all));
  const minRaw = Math.min(0, ...all);
  const min = minRaw < 0 ? -niceMax(-minRaw) : 0;
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (labels.length <= 1 ? innerW / 2 : (i / (labels.length - 1)) * innerW);
  const y = (v: number) => PAD.top + ((max - v) / (max - min)) * innerH;
  const ticks = [max, (max + min) / 2, min].filter((v, i, a) => a.indexOf(v) === i);

  return (
    <figure>
      <Legend series={series} />
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={title}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--border)" />
            <text x={PAD.left - 6} y={y(t) + 3} textAnchor="end" className="fill-[var(--subtle)] font-mono text-[10px]">
              {formatEur(t)}
            </text>
          </g>
        ))}
        {series.map((s) => (
          <g key={s.label}>
            <polyline
              points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")}
              fill="none"
              stroke={s.color}
              strokeWidth={2}
              strokeLinejoin="round"
              pathLength={1}
              className="chart-draw"
            />
            {s.values.map((v, i) => (
              <circle key={i} cx={x(i)} cy={y(v)} r={2.5} fill={s.color}>
                <title>{`${labels[i]} · ${s.label}: ${formatEur(v)}`}</title>
              </circle>
            ))}
          </g>
        ))}
        {labels.map(
          (label, i) =>
            (labels.length <= 14 || i % Math.ceil(labels.length / 12) === 0) && (
              <text key={label + i} x={x(i)} y={H - 6} textAnchor="middle" className="fill-[var(--subtle)] text-[10px]">
                {label}
              </text>
            ),
        )}
      </svg>
    </figure>
  );
}

/** Horizontal share bars (e.g. allocation by type). */
export function ShareBars({ items }: { items: { label: string; value: number; color: string }[] }) {
  const total = items.reduce((s, i) => s + i.value, 0);
  if (total <= 0) return null;
  return (
    <div className="space-y-2">
      <div className="flex h-2.5 overflow-hidden rounded-full bg-surface-2">
        {items.map((i) => (
          <div key={i.label} style={{ width: `${(i.value / total) * 100}%`, background: i.color }} />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {items.map((i) => (
          <span key={i.label} className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-sm" style={{ background: i.color }} />
            {i.label} <span className="font-mono tabular-nums">{Math.round((i.value / total) * 100)} %</span>
          </span>
        ))}
      </div>
    </div>
  );
}

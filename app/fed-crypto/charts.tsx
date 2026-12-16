"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** Width of a container, tracked as it resizes (charts redraw at their real width, never scaled). */
export function useWidth<T extends HTMLElement>(fallback = 720) {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(260, Math.floor(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Round tick values covering [min, max]. */
export function niceTicks(min: number, max: number, count = 5): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [];
  if (min === max) return [min];
  const raw = (max - min) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + step * 1e-9; v += step) out.push(Math.round(v / step) * step);
  return out;
}

export type Series = { key: string; label: string; color: string; values: (number | null)[]; area?: boolean; width?: number };
export type RefLine = { y: number; label: string };
export type Marker = { i: number; color: string; label: string };

type Pad = { top: number; right: number; bottom: number; left: number };
const PAD: Pad = { top: 14, right: 16, bottom: 26, left: 48 };

function Tooltip({ x, y, width, children }: { x: number; y: number; width: number; children: ReactNode }) {
  const left = Math.min(Math.max(8, x + 14), width - 200);
  return (
    <div className="fx-tip" style={{ left, top: Math.max(0, y - 10) }} role="status">
      {children}
    </div>
  );
}

export function TipRow({ color, value, label, kind = "line" }: { color: string; value: string; label: string; kind?: "line" | "dot" }) {
  return (
    <div className="fx-tip-row">
      <span className={kind === "line" ? "fx-key-line" : "fx-key-dot"} style={{ background: color }} />
      <b>{value}</b>
      <span>{label}</span>
    </div>
  );
}

/**
 * A time-series panel: one y-axis, a crosshair that snaps to the nearest day, and one tooltip
 * listing every series. Panels sharing `hover`/`setHover` move their crosshairs together.
 */
export function LineChart({
  labels,
  series,
  height = 220,
  yFormat = (v) => String(v),
  tipFormat,
  xTick,
  log = false,
  zero = false,
  refs = [],
  markers = [],
  hover,
  setHover,
  yDomain,
  showXAxis = true,
  endLabels = false,
  ariaLabel,
}: {
  labels: string[];
  series: Series[];
  height?: number;
  yFormat?: (v: number) => string;
  tipFormat?: (v: number, s: Series) => string;
  xTick: (label: string, i: number) => string | null;
  log?: boolean;
  zero?: boolean;
  refs?: RefLine[];
  markers?: Marker[];
  hover: number | null;
  setHover: (i: number | null) => void;
  yDomain?: [number, number];
  showXAxis?: boolean;
  /** Name each line at its right end (for lines whose colors sit close under color-vision deficiency). */
  endLabels?: boolean;
  ariaLabel: string;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const pad = { ...PAD, bottom: showXAxis ? PAD.bottom : 8, right: endLabels ? 70 : PAD.right };
  const n = labels.length;
  const vals = series.flatMap((s) => s.values.filter((v): v is number => v !== null && Number.isFinite(v) && (!log || v > 0)));
  let lo = yDomain?.[0] ?? Math.min(...vals, ...(zero ? [0] : []), ...refs.map((r) => r.y));
  let hi = yDomain?.[1] ?? Math.max(...vals, ...(zero ? [0] : []), ...refs.map((r) => r.y));
  if (!vals.length) [lo, hi] = [0, 1];
  if (!log) {
    const span = hi - lo || 1;
    lo -= span * 0.04;
    hi += span * 0.04;
  } else if (!yDomain) {
    // Reach down to the next doubling tick so the lowest line has a labelled gridline under it.
    lo = Math.min(lo * 0.95, 100 * 2 ** Math.floor(Math.log2(lo / 100)));
    hi *= 1.04;
  }
  const t = log ? (v: number) => Math.log(v) : (v: number) => v;
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const xAt = (i: number) => pad.left + (n <= 1 ? 0 : (i / (n - 1)) * plotW);
  const yAt = (v: number) => pad.top + plotH - ((t(v) - t(lo)) / (t(hi) - t(lo) || 1)) * plotH;
  const ticks = log
    ? [12.5, 25, 50, 100, 200, 400, 800, 1600].filter((v) => v >= lo * 0.98 && v <= hi * 1.02)
    : niceTicks(lo, hi, Math.max(3, Math.round(plotH / 45)));
  const xTicks: { i: number; text: string }[] = [];
  labels.forEach((l, i) => {
    const text = xTick(l, i);
    if (text) xTicks.push({ i, text });
  });
  const minGap = 56;
  // Years claim their spot first, then months fill in wherever they still fit.
  const keptX: typeof xTicks = [];
  const major = (t: string) => /^\d{4}$/.test(t);
  for (const tk of [...xTicks.filter((t) => major(t.text)), ...xTicks.filter((t) => !major(t.text))])
    if (keptX.every((k) => Math.abs(xAt(tk.i) - xAt(k.i)) >= minGap)) keptX.push(tk);
  keptX.sort((p, q) => p.i - q.i);

  const pathOf = (values: (number | null)[]) => {
    let d = "";
    let pen = false;
    values.forEach((v, i) => {
      if (v === null || !Number.isFinite(v) || (log && v <= 0)) {
        pen = false;
        return;
      }
      d += `${pen ? "L" : "M"}${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`;
      pen = true;
    });
    return d;
  };
  const areaOf = (values: (number | null)[]) => {
    const base = yAt(log ? lo : Math.max(lo, Math.min(hi, 0)));
    let d = "";
    let start = -1;
    let last = -1;
    const close = () => {
      if (start >= 0) d += `L${xAt(last).toFixed(1)},${base}L${xAt(start).toFixed(1)},${base}Z`;
      start = -1;
    };
    values.forEach((v, i) => {
      if (v === null || !Number.isFinite(v)) return close();
      d += `${start < 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`;
      if (start < 0) start = i;
      last = i;
    });
    close();
    return d;
  };

  const onMove = (event: React.PointerEvent<SVGRectElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const px = event.clientX - box.left;
    setHover(Math.max(0, Math.min(n - 1, Math.round((px / box.width) * (n - 1)))));
  };
  const onKey = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowLeft") setHover(Math.max(0, (hover ?? n) - 1));
    else if (event.key === "ArrowRight") setHover(Math.min(n - 1, (hover ?? -1) + 1));
    else if (event.key === "Escape") setHover(null);
    else return;
    event.preventDefault();
  };

  const hx = hover !== null ? xAt(hover) : 0;
  return (
    <div ref={ref} className="fx-chart" style={{ height }}>
      <svg width={width} height={height} role="img" aria-label={ariaLabel} tabIndex={0} onKeyDown={onKey} onBlur={() => setHover(null)}>
        {ticks.map((v) => (
          <g key={v}>
            <line className="fx-grid" x1={pad.left} x2={width - pad.right} y1={yAt(v)} y2={yAt(v)} />
            <text className="fx-tick" x={pad.left - 8} y={yAt(v) + 4} textAnchor="end">
              {yFormat(v)}
            </text>
          </g>
        ))}
        {zero && !log && lo < 0 && hi > 0 && <line className="fx-axis" x1={pad.left} x2={width - pad.right} y1={yAt(0)} y2={yAt(0)} />}
        {showXAxis && <line className="fx-axis" x1={pad.left} x2={width - pad.right} y1={pad.top + plotH} y2={pad.top + plotH} />}
        {showXAxis &&
          keptX.map((tk) => (
            <text key={tk.i} className="fx-tick" x={xAt(tk.i)} y={height - 8} textAnchor="middle">
              {tk.text}
            </text>
          ))}
        {refs.map((r, k) => (
          <g key={`${r.label}-${k}`}>
            <line className="fx-ref" x1={pad.left} x2={width - pad.right} y1={yAt(r.y)} y2={yAt(r.y)} />
            {r.label.trim() && (
              <text className="fx-ref-label" x={width - pad.right} y={yAt(r.y) - 5} textAnchor="end">
                {r.label}
              </text>
            )}
          </g>
        ))}
        {series.map((s) => s.area && <path key={`${s.key}-a`} d={areaOf(s.values)} fill={s.color} opacity={0.1} />)}
        {series.map((s) => (
          <path key={s.key} d={pathOf(s.values)} fill="none" stroke={s.color} strokeWidth={s.width ?? 2} strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {endLabels &&
          series.map((s) => {
            let i = s.values.length - 1;
            while (i >= 0 && (s.values[i] === null || !Number.isFinite(s.values[i]!))) i--;
            if (i < 0) return null;
            return (
              <text key={`${s.key}-end`} className="fx-end-label" x={xAt(i) + 8} y={yAt(s.values[i]!) + 4}>
                {s.label}
              </text>
            );
          })}
        {markers.map((m) => (
          <line key={`${m.i}-${m.label}`} x1={xAt(m.i)} x2={xAt(m.i)} y1={pad.top} y2={pad.top + 7} stroke={m.color} strokeWidth={3} strokeLinecap="round" />
        ))}
        {hover !== null && (
          <g>
            <line className="fx-cross" x1={hx} x2={hx} y1={pad.top} y2={pad.top + plotH} />
            {series.map((s) => {
              const v = s.values[hover];
              return v !== null && Number.isFinite(v) && (!log || v > 0) ? (
                <circle key={s.key} cx={hx} cy={yAt(v)} r={4} fill={s.color} className="fx-ring" />
              ) : null;
            })}
          </g>
        )}
        <rect
          x={pad.left}
          y={0}
          width={plotW}
          height={height}
          fill="transparent"
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHover(null)}
        />
      </svg>
      {hover !== null && (
        <Tooltip x={hx} y={pad.top} width={width}>
          <div className="fx-tip-head">{labels[hover]}</div>
          {series.map((s) => {
            const v = s.values[hover];
            return <TipRow key={s.key} color={s.color} value={v === null || !Number.isFinite(v) ? "—" : (tipFormat ?? yFormat)(v, s)} label={s.label} />;
          })}
          {markers
            .filter((m) => m.i === hover)
            .map((m) => (
              <div key={m.label} className="fx-tip-note">
                {m.label}
              </div>
            ))}
        </Tooltip>
      )}
    </div>
  );
}

/** Columns rising from one baseline (negative ones hang below it), with optional reference lines. */
export function BarChart({
  labels,
  values,
  colors,
  height = 220,
  yFormat = (v) => String(v),
  tip,
  refs = [],
  xTick,
  ariaLabel,
  highlight,
}: {
  labels: string[];
  values: (number | null)[];
  colors: (v: number, i: number) => string;
  height?: number;
  yFormat?: (v: number) => string;
  tip: (i: number) => ReactNode;
  refs?: RefLine[];
  xTick?: (label: string, i: number) => string | null;
  ariaLabel: string;
  highlight?: number;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const pad = PAD;
  const n = labels.length;
  const vals = values.filter((v): v is number => v !== null);
  let lo = Math.min(0, ...vals, ...refs.map((r) => r.y));
  let hi = Math.max(0, ...vals, ...refs.map((r) => r.y));
  const span = hi - lo || 1;
  hi += span * 0.08;
  lo -= lo < 0 ? span * 0.08 : 0;
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const slot = plotW / n;
  const barW = Math.max(2, Math.min(24, slot - 2));
  const xAt = (i: number) => pad.left + slot * (i + 0.5);
  const yAt = (v: number) => pad.top + plotH - ((v - lo) / (hi - lo)) * plotH;
  const ticks = niceTicks(lo, hi, Math.max(3, Math.round(plotH / 45)));
  const r = Math.min(4, barW / 2);
  const bar = (i: number, v: number) => {
    const x0 = xAt(i) - barW / 2;
    const y0 = yAt(0);
    const y1 = yAt(v);
    const h = Math.abs(y1 - y0);
    if (h < 0.5) return `M${x0},${y0}h${barW}`;
    const rr = Math.min(r, h);
    if (v >= 0) return `M${x0},${y0}V${y1 + rr}Q${x0},${y1} ${x0 + rr},${y1}H${x0 + barW - rr}Q${x0 + barW},${y1} ${x0 + barW},${y1 + rr}V${y0}Z`;
    return `M${x0},${y0}V${y1 - rr}Q${x0},${y1} ${x0 + rr},${y1}H${x0 + barW - rr}Q${x0 + barW},${y1} ${x0 + barW},${y1 - rr}V${y0}Z`;
  };
  return (
    <div ref={ref} className="fx-chart" style={{ height }}>
      <svg width={width} height={height} role="img" aria-label={ariaLabel}>
        {ticks.map((v) => (
          <g key={v}>
            <line className="fx-grid" x1={pad.left} x2={width - pad.right} y1={yAt(v)} y2={yAt(v)} />
            <text className="fx-tick" x={pad.left - 8} y={yAt(v) + 4} textAnchor="end">
              {yFormat(v)}
            </text>
          </g>
        ))}
        {refs.map((rf, k) => (
          <g key={`${rf.label}-${k}`}>
            <line className="fx-ref" x1={pad.left} x2={width - pad.right} y1={yAt(rf.y)} y2={yAt(rf.y)} />
            {rf.label.trim() && (
              <text className="fx-ref-label" x={width - pad.right} y={yAt(rf.y) - 5} textAnchor="end">
                {rf.label}
              </text>
            )}
          </g>
        ))}
        {values.map((v, i) =>
          v === null ? null : (
            <path key={i} d={bar(i, v)} fill={colors(v, i)} opacity={hover === null || hover === i ? 1 : 0.55} stroke={highlight === i ? "var(--fx-ink)" : "none"} strokeWidth={highlight === i ? 1.5 : 0} />
          )
        )}
        <line className="fx-axis" x1={pad.left} x2={width - pad.right} y1={yAt(0)} y2={yAt(0)} />
        {xTick &&
          (() => {
            // Drop any label that would collide with the last one drawn (about 6.5px a character).
            let lastRight = -Infinity;
            return labels.map((l, i) => {
              const text = xTick(l, i);
              if (!text) return null;
              const half = (text.length * 6.5) / 2;
              if (xAt(i) - half < lastRight + 8) return null;
              lastRight = xAt(i) + half;
              return (
                <text key={i} className="fx-tick" x={xAt(i)} y={height - 8} textAnchor="middle">
                  {text}
                </text>
              );
            });
          })()}
        {labels.map((l, i) => (
          <rect
            key={`hit-${i}`}
            x={xAt(i) - slot / 2}
            y={pad.top}
            width={slot}
            height={plotH}
            fill="transparent"
            tabIndex={0}
            aria-label={l}
            onPointerEnter={() => setHover(i)}
            onPointerLeave={() => setHover(null)}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(null)}
          />
        ))}
      </svg>
      {hover !== null && (
        <Tooltip x={xAt(hover)} y={pad.top} width={width}>
          {tip(hover)}
        </Tooltip>
      )}
    </div>
  );
}

export type Point = { x: number; y: number; label: string; note?: string };

/** Dots with a fitted line; the nearest dot within reach of the pointer gets the tooltip. */
export function Scatter({
  points,
  color,
  fit,
  height = 300,
  xFormat = (v) => String(v),
  yFormat = (v) => String(v),
  xTitle,
  yTitle,
  callouts = [],
  ariaLabel,
}: {
  points: Point[];
  color: string;
  fit?: { slope: number; intercept: number; label: string };
  height?: number;
  xFormat?: (v: number) => string;
  yFormat?: (v: number) => string;
  xTitle: string;
  yTitle: string;
  callouts?: string[];
  ariaLabel: string;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const pad = { top: 16, right: 18, bottom: 44, left: 52 };
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const xr = Math.max(...xs.map(Math.abs), 1) * 1.1;
  const yr = Math.max(...ys.map(Math.abs), 1) * 1.1;
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const xAt = (v: number) => pad.left + ((v + xr) / (2 * xr)) * plotW;
  const yAt = (v: number) => pad.top + plotH - ((v + yr) / (2 * yr)) * plotH;
  const onMove = (event: React.PointerEvent<SVGRectElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const px = event.clientX - box.left + pad.left;
    const py = event.clientY - box.top + pad.top;
    let best = -1;
    let bestD = 30 * 30;
    points.forEach((p, i) => {
      const d = (xAt(p.x) - px) ** 2 + (yAt(p.y) - py) ** 2;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    setHover(best >= 0 ? best : null);
  };
  /**
   * Callouts in priority order. Each tries beside the dot (outward side first), then above and below,
   * and is dropped if every spot would overlap an earlier label or leave the plot. Spots that cover
   * another dot are used only when nothing cleaner fits.
   */
  const calloutLabels = () => {
    type Box = { x0: number; x1: number; y0: number; y1: number };
    const placed: Box[] = [];
    const hits = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
    const out: ReactNode[] = [];
    for (const label of callouts) {
      const i = points.findIndex((p) => p.label === label);
      if (i < 0) continue;
      const cx = xAt(points[i].x);
      const cy = yAt(points[i].y);
      const w = label.length * 6.3;
      const out1: "start" | "end" = points[i].x > 0 ? "end" : "start";
      const spots: { anchor: "start" | "middle" | "end"; dx: number; dy: number }[] = [
        { anchor: out1, dx: out1 === "end" ? -9 : 9, dy: 4 },
        { anchor: out1 === "end" ? "start" : "end", dx: out1 === "end" ? 9 : -9, dy: 4 },
        { anchor: "middle", dx: 0, dy: -10 },
        { anchor: "middle", dx: 0, dy: 19 },
      ];
      const boxOf = (o: (typeof spots)[number]): Box => {
        const tx = cx + o.dx;
        const x0 = o.anchor === "end" ? tx - w : o.anchor === "middle" ? tx - w / 2 : tx;
        return { x0, x1: x0 + w, y0: cy + o.dy - 11, y1: cy + o.dy + 3 };
      };
      const fits = (b: Box) => b.x0 >= pad.left && b.x1 <= width - pad.right && b.y0 >= pad.top && b.y1 <= pad.top + plotH && !placed.some((q) => hits(q, b));
      const clear = (b: Box) =>
        !points.some((q, j) => j !== i && hits(b, { x0: xAt(q.x) - 5, x1: xAt(q.x) + 5, y0: yAt(q.y) - 5, y1: yAt(q.y) + 5 }));
      const spot = spots.find((o) => fits(boxOf(o)) && clear(boxOf(o))) ?? spots.find((o) => fits(boxOf(o)));
      if (!spot) continue;
      placed.push(boxOf(spot));
      out.push(
        <text key={`c${i}`} className="fx-callout" x={cx + spot.dx} y={cy + spot.dy} textAnchor={spot.anchor}>
          {label}
        </text>
      );
    }
    return out;
  };

  return (
    <div ref={ref} className="fx-chart" style={{ height }}>
      <svg width={width} height={height} role="img" aria-label={ariaLabel}>
        {niceTicks(-yr, yr, 6).map((v) => (
          <g key={`y${v}`}>
            <line className={v === 0 ? "fx-axis" : "fx-grid"} x1={pad.left} x2={width - pad.right} y1={yAt(v)} y2={yAt(v)} />
            <text className="fx-tick" x={pad.left - 8} y={yAt(v) + 4} textAnchor="end">
              {yFormat(v)}
            </text>
          </g>
        ))}
        {niceTicks(-xr, xr, 6).map((v) => (
          <g key={`x${v}`}>
            {v === 0 && <line className="fx-axis" x1={xAt(0)} x2={xAt(0)} y1={pad.top} y2={pad.top + plotH} />}
            <text className="fx-tick" x={xAt(v)} y={pad.top + plotH + 16} textAnchor="middle">
              {xFormat(v)}
            </text>
          </g>
        ))}
        <text className="fx-axis-title" x={pad.left + plotW / 2} y={height - 6} textAnchor="middle">
          {xTitle}
        </text>
        <text className="fx-axis-title" x={12} y={pad.top + plotH / 2} textAnchor="middle" transform={`rotate(-90 12 ${pad.top + plotH / 2})`}>
          {yTitle}
        </text>
        {fit && (
          <g>
            <line
              className="fx-fit"
              x1={xAt(-xr)}
              y1={yAt(Math.max(-yr, Math.min(yr, fit.intercept - fit.slope * xr)))}
              x2={xAt(xr)}
              y2={yAt(Math.max(-yr, Math.min(yr, fit.intercept + fit.slope * xr)))}
            />
          </g>
        )}
        {points.map((p, i) => (
          <circle key={i} cx={xAt(p.x)} cy={yAt(p.y)} r={hover === i ? 6 : 5} fill={color} className="fx-ring" />
        ))}
        {calloutLabels()}
        <rect x={pad.left} y={pad.top} width={plotW} height={plotH} fill="transparent" onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)} />
      </svg>
      {hover !== null && (
        <Tooltip x={xAt(points[hover].x)} y={yAt(points[hover].y) - 30} width={width}>
          <div className="fx-tip-head">{points[hover].label}</div>
          <TipRow color={color} kind="dot" value={yFormat(points[hover].y)} label={yTitle} />
          <div className="fx-tip-row">
            <span className="fx-key-blank" />
            <b>{xFormat(points[hover].x)}</b>
            <span>{xTitle}</span>
          </div>
          {points[hover].note && <div className="fx-tip-note">{points[hover].note}</div>}
        </Tooltip>
      )}
    </div>
  );
}

/** A table view behind a disclosure, so no value is reachable only by hovering. */
export function TableView({ caption, head, rows }: { caption: string; head: string[]; rows: (string | number)[][] }) {
  return (
    <details className="fx-table-view">
      <summary>Table view</summary>
      <div className="fx-table-wrap">
        <table>
          <caption>{caption}</caption>
          <thead>
            <tr>
              {head.map((h) => (
                <th key={h} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {r.map((c, j) => (
                  <td key={j}>{c}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export function Legend({ items }: { items: { color: string; label: string; kind?: "line" | "dot" | "rect" | "dash" }[] }) {
  return (
    <ul className="fx-legend">
      {items.map((it) => (
        <li key={it.label}>
          <span
            className={it.kind === "dot" ? "fx-key-dot" : it.kind === "rect" ? "fx-key-rect" : it.kind === "dash" ? "fx-key-dash" : "fx-key-line"}
            style={it.kind === "dash" ? { borderColor: it.color } : { background: it.color }}
          />
          {it.label}
        </li>
      ))}
    </ul>
  );
}

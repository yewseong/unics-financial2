import React, { useEffect, useRef, useState } from 'react';
import { rm } from './parts.tsx';

export interface Series { label: string; color: string; values: number[]; area?: boolean } // one value for each of the 60 months
interface Props { label: string; series: Series[]; format: (n: number) => string; axis: (n: number) => string; extra?: (month: number) => string }

const STEPS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1e3, 2e3, 2500, 5e3, 1e4, 2e4, 25e3, 5e4, 1e5, 2e5, 25e4, 5e5, 1e6, 2e6, 5e6];
export const shortMoney = (n: number) => (n === 0 ? '0' : rm(n).replace('RM', '').replace(/\.00m$/, 'm'));

// 60 months of one scenario. Areas are stacked; lines are drawn over them. Point, tap or use the arrow keys to read a month
export const MonthChart: React.FC<Props> = ({ label, series, format, axis, extra }) => {
  const ref = useRef<SVGSVGElement>(null);
  const [W, setW] = useState(0);
  const [month, setMonth] = useState(12);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = 320, x0 = 52, x1 = W - 14, y0 = 12, y1 = H - 28;
  const areas = series.filter((s) => s.area), lines = series.filter((s) => !s.area);
  const tops = areas.map((_, i) => Array.from({ length: 60 }, (_x, m) => areas.slice(0, i + 1).reduce((a, s) => a + s.values[m], 0)));
  const every = [...tops.flat(), ...lines.flatMap((s) => s.values), 0];
  const low = Math.min(...every), high = Math.max(...every), step = STEPS.find((t) => (high - low) / t <= 6) ?? 1e7;
  const lo = Math.floor(low / step) * step, hi = Math.max(Math.ceil(high / step) * step, lo + step);
  const X = (i: number) => x0 + (i / 59) * (x1 - x0);
  const Y = (v: number) => y1 - ((v - lo) / (hi - lo)) * (y1 - y0);
  const path = (v: number[]) => v.map((n, i) => `${X(i).toFixed(1)},${Y(n).toFixed(1)}`);
  const ticks = Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, i) => lo + i * step);
  const point = (e: React.PointerEvent) => {
    const box = ref.current!.getBoundingClientRect();
    setMonth(Math.min(60, Math.max(1, Math.round(((e.clientX - box.left - x0) / (x1 - x0)) * 59) + 1)));
  };
  const key = (e: React.KeyboardEvent) => {
    const by = { ArrowLeft: -1, ArrowRight: 1, PageDown: -12, PageUp: 12 }[e.key];
    if (by) { e.preventDefault(); setMonth(Math.min(60, Math.max(1, month + by))); }
  };
  return (
    <>
      <div className="read" aria-live="polite">
        <strong>Month {month}</strong>
        {series.map((s) => (
          <span key={s.label}><i className={s.area ? 'sq' : ''} style={{ background: s.color }} />{s.label} <b>{format(s.values[month - 1])}</b></span>
        ))}
        {extra && <span>{extra(month)}</span>}
      </div>
      <svg ref={ref} className="mch" role="img" tabIndex={0} aria-label={`${label}. Use the left and right arrow keys to read each month`} onPointerMove={point} onPointerDown={point} onKeyDown={key}>
        {W > 0 && (
          <>
            {areas.map((s, i) => (
              <path key={s.label} d={`M${[...path(tops[i]), ...path(i ? tops[i - 1] : Array(60).fill(0)).reverse()].join('L')}Z`} fill={s.color} />
            ))}
            {ticks.map((t) => (
              <g key={t}>
                <line x1={x0} x2={x1} y1={Y(t)} y2={Y(t)} stroke={t === 0 ? 'var(--mut)' : 'var(--line)'} strokeWidth="1" opacity={t === 0 ? 1 : 0.7} />
                <text x={x0 - 8} y={Y(t) + 4} textAnchor="end">{axis(t)}</text>
              </g>
            ))}
            {(W < 480 ? [1, 24, 60] : [1, 12, 24, 36, 48, 60]).map((m) => (
              <text key={m} x={X(m - 1)} y={H - 6} textAnchor={m === 60 ? 'end' : m === 1 ? 'start' : 'middle'}>Month {m}</text>
            ))}
            {lines.map((s) => <g key={s.label} fill="none" strokeLinejoin="round"><path d={`M${path(s.values).join('L')}`} stroke="var(--card)" strokeWidth="6" /><path d={`M${path(s.values).join('L')}`} stroke={s.color} strokeWidth="3" /></g>)}
            <line x1={X(month - 1)} x2={X(month - 1)} y1={y0} y2={y1} stroke="var(--ink)" strokeDasharray="3 4" />
            {lines.map((s) => <circle key={s.label} cx={X(month - 1)} cy={Y(s.values[month - 1])} r="5" fill={s.color} stroke="var(--card)" strokeWidth="2" />)}
          </>
        )}
      </svg>
    </>
  );
};

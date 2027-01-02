import React, { useEffect, useRef, useState } from 'react';
import type { Inputs } from '../engine.ts';
import { moneyRunsOut } from '../utils/driverComparison.ts';
import type { Result } from '../utils/pageFigures.ts';
import { YEARS } from '../utils/pageFigures.ts';

// Short money: RM35.51, RM4,521, RM292k, RM1.59m
export function rm(n: number): string {
  const a = Math.abs(n);
  const t = a >= 999500 ? `${(a / 1e6).toFixed(2)}m` : a >= 9950 ? `${Math.round(a / 1e3)}k`
    : a < 100 && a % 1 > 0.004 ? a.toFixed(2) : Math.round(a).toLocaleString('en');
  return `${n < 0 && !/^0(\.00)?$/.test(t) ? '\u2212' : ''}RM${t}`;
}
export const num = (n: number) => Math.round(n).toLocaleString('en');

export const Stat: React.FC<{ label: string; value: string; base: string; bad?: boolean }> = ({ label, value, base, bad }) => (
  <div className="st"><span>{label}</span><b className={bad ? 'bad' : ''}>{value}</b><small>Base: {base}</small></div>
);

export const Box: React.FC<{ title: string; legend?: boolean; children: React.ReactNode }> = ({ title, legend = true, children }) => (
  <section className="bx">
    <header>
      <h2>{title}</h2>
      {legend && <p className="key"><i className="b" />Base <i className="s" />Scenario</p>}
    </header>
    {children}
  </section>
);

export const Bar: React.FC<{ kind: 'b' | 's'; value: number; max: number; text: string }> = ({ kind, value, max, text }) => (
  <div className="ln">
    <i className={`${kind} ${value < 0 ? 'neg' : ''}`} style={{ width: `${(Math.abs(value) / max) * 72}%` }} />
    <em><span className="sr">{kind === 'b' ? 'Base: ' : 'Scenario: '}</span>{text}</em>
  </div>
);

export type PairRow = [label: string, base: number, scenario: number];
export const Pairs: React.FC<{ rows: PairRow[]; format: (n: number) => string }> = ({ rows, format }) => {
  const max = Math.max(...rows.flatMap((r) => [Math.abs(r[1]), Math.abs(r[2])]), 1e-9);
  return (
    <div>
      {rows.map(([label, b, s]) => (
        <div className="dr" key={label}>
          <span>{label}</span>
          <div><Bar kind="b" value={b} max={max} text={format(b)} /><Bar kind="s" value={s} max={max} text={format(s)} /></div>
        </div>
      ))}
    </div>
  );
};
export const yearRows = (base: Result, scenario: Result, get: (r: Result, y: number) => number): PairRow[] =>
  YEARS.map((y) => [`Year ${y}`, get(base, y), get(scenario, y)]);

// Total cash by month for base and scenario, with the money committed as a dashed line
export const CashChart: React.FC<{ base: Result; scenario: Result; inputs: Inputs }> = ({ base, scenario, inputs }) => {
  const ref = useRef<SVGSVGElement>(null);
  const [W, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = 360, x0 = 58, x1 = W - 16, y0 = 12, y1 = H - 28;
  const limit = -inputs.funding;
  const values = [...base.months, ...scenario.months].map((m) => m.cumulative);
  const low = Math.min(...values, limit), high = Math.max(...values, 0), span = high - low || 1;
  const lo = low - span * 0.07, hi = high + span * 0.07;
  const first = Math.min(base.months[0].m, scenario.months[0].m);
  const X = (m: number) => x0 + ((m - first) / (60 - first)) * (x1 - x0);
  const Y = (v: number) => y1 - ((v - lo) / (hi - lo)) * (y1 - y0);
  const step = [1e5, 25e4, 5e5, 1e6, 25e5, 5e6, 1e7, 25e6].find((t) => span / t <= 5) ?? 1e8;
  const ticks: number[] = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi; t += step) ticks.push(t);
  const path = (r: Result) => `M${r.months.map((m) => `${X(m.m)},${Y(m.cumulative)}`).join('L')}`;
  const out = moneyRunsOut(scenario, inputs.funding);
  return (
    <svg ref={ref} className="cash" role="img" aria-label="Total cash by month, base and scenario">
      {W > 0 && (
        <>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={x0} x2={x1} y1={Y(t)} y2={Y(t)} stroke="var(--line)" strokeWidth={t === 0 ? 2 : 1} />
              <text x={x0 - 8} y={Y(t) + 4} textAnchor="end">{t === 0 ? '0' : rm(t).replace('RM', '').replace('.00m', 'm').replace(/0m$/, 'm')}</text>
            </g>
          ))}
          {(W < 480 ? [1, 24, 60] : [1, 12, 24, 36, 48, 60]).map((m) => (
            <text key={m} x={X(m)} y={H - 6} textAnchor={m === 60 ? 'end' : m === 1 ? 'start' : 'middle'}>{m === 1 ? 'Launch' : `Month ${m}`}</text>
          ))}
          <line x1={x0} x2={x1} y1={Y(limit)} y2={Y(limit)} stroke="var(--bad)" strokeWidth="2" strokeDasharray="6 5" />
          <text x={x1} y={Y(limit) - 7} textAnchor="end" style={{ fill: 'var(--bad)', fontWeight: 600 }}>{rm(inputs.funding)} spent</text>
          <path d={path(base)} fill="none" stroke="var(--base)" strokeWidth="3" />
          <path d={path(scenario)} fill="none" stroke="var(--sc)" strokeWidth="3.5" />
          {out !== null && (
            <>
              <circle cx={X(out)} cy={Y(limit)} r="6" fill="var(--bad)" />
              <text x={Math.max(X(out), x0 + 180)} y={Y(limit) + 22} textAnchor="end" style={{ fill: 'var(--bad)', fontWeight: 700, fontSize: 14 }}>
                {out > 0 ? `Money gone in month ${out}` : 'Money gone before launch'}
              </text>
            </>
          )}
        </>
      )}
    </svg>
  );
};

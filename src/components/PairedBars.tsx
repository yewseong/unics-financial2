import React from 'react';
import { formatRM } from '../utils/format.ts';

export interface PairedBarRow {
  label: string;
  base: number;
  scenario: number;
  format?: 'money' | 'number' | 'percent' | 'decimal';
}

interface PairedBarsProps {
  rows: PairedBarRow[];
  maxVal?: number;
}

export const PairedBars: React.FC<PairedBarsProps> = ({ rows, maxVal }) => {
  const calculatedMax = maxVal ?? Math.max(...rows.flatMap((r) => [Math.abs(r.base), Math.abs(r.scenario)]), 1);

  const formatVal = (val: number, fmt?: string) => {
    if (fmt === 'money') return formatRM(val);
    if (fmt === 'percent') return `${val.toFixed(1)}%`;
    if (fmt === 'decimal') return val.toFixed(2);
    return val.toLocaleString(undefined, { maximumFractionDigits: 1 });
  };

  return (
    <div className="space-y-4">
      {rows.map((r, idx) => {
        const baseWidth = Math.min(100, Math.max(3, (Math.abs(r.base) / calculatedMax) * 100));
        const scenWidth = Math.min(100, Math.max(3, (Math.abs(r.scenario) / calculatedMax) * 100));

        return (
          <div key={idx} className="space-y-1.5 text-xs sm:text-sm">
            <div className="font-semibold text-slate-800 dark:text-slate-200">{r.label}</div>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="w-16 text-[11px] text-slate-400 font-mono">Base</span>
                <div className="flex-1 bg-slate-100 dark:bg-slate-800 h-2.5 rounded overflow-hidden">
                  <div
                    className={`h-full ${r.base < 0 ? 'bg-[#B3341F]' : 'bg-[#3F72AF]'}`}
                    style={{ width: `${baseWidth}%` }}
                  ></div>
                </div>
                <span className="w-24 text-right font-mono font-medium">{formatVal(r.base, r.format)}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-16 text-[11px] text-slate-400 font-mono">Scenario</span>
                <div className="flex-1 bg-slate-100 dark:bg-slate-800 h-2.5 rounded overflow-hidden">
                  <div
                    className={`h-full ${r.scenario < 0 ? 'bg-[#B3341F]' : 'bg-[#112D4E] dark:bg-slate-200'}`}
                    style={{ width: `${scenWidth}%` }}
                  ></div>
                </div>
                <span className="w-24 text-right font-mono font-bold">{formatVal(r.scenario, r.format)}</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

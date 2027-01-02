import React, { useState, useEffect } from 'react';
import { Inputs } from '../engine.ts';
import { calculateProfitDrivers } from '../utils/drivers.ts';
import { formatRM } from '../utils/format.ts';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';

interface ProfitDriversProps {
  inputs: Inputs;
}

export const ProfitDrivers: React.FC<ProfitDriversProps> = ({ inputs }) => {
  const [drivers, setDrivers] = useState(() => calculateProfitDrivers(inputs));

  // Debounce driver calculations by 150ms per Prompt 8 Item 20
  useEffect(() => {
    const timer = setTimeout(() => {
      setDrivers(calculateProfitDrivers(inputs));
    }, 150);
    return () => clearTimeout(timer);
  }, [inputs]);

  // Max delta for relative bar scaling
  const maxDelta = Math.max(1, ...drivers.map((d) => Math.abs(d.deltaCash)));

  return (
    <section id="drivers" className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-slate-200 dark:border-slate-800">
      <div className="space-y-6">
        <div>
          <h2 className="font-heading text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            The Metrics That Decide Profit
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-3xl">
            Ranked by impact on 5-year cumulative cash if improved by 10%. Shows which levers deliver the largest bottom-line swing and the breakeven threshold needed to reach zero cash.
          </p>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-4 text-[13px] text-slate-500 dark:text-slate-400 pb-2">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-[#112D4E] dark:bg-[#7FA8D9]" aria-hidden="true" />
            <span className="font-medium text-slate-700 dark:text-slate-200">Top 3 Primary Drivers</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-[#3F72AF] dark:bg-slate-600" aria-hidden="true" />
            <span>Secondary Drivers</span>
          </div>
          <span className="text-slate-400">·</span>
          <span>Tested with 10% favorable shift per parameter</span>
        </div>

        {/* Driver Bars List */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-6 shadow-xs space-y-4">
          {drivers.map((item, index) => {
            const barWidthPct = Math.max(2, (Math.abs(item.deltaCash) / maxDelta) * 100);

            return (
              <div
                key={item.key}
                className="group flex flex-col md:flex-row md:items-center justify-between gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800/80 last:border-b-0 last:pb-0"
              >
                {/* Driver Name & Current Value */}
                <div className="md:w-64 shrink-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-mono text-slate-400 dark:text-slate-500 w-5">
                      0{index + 1}
                    </span>
                    <span className={`text-sm font-semibold ${item.isTopThree ? 'text-slate-900 dark:text-white font-bold' : 'text-slate-700 dark:text-slate-300'}`}>
                      {item.label}
                    </span>
                  </div>
                  <div className="text-[13px] text-slate-400 dark:text-slate-500 ml-7 flex items-center gap-1">
                    <span>Current:</span>
                    <span className="font-mono text-slate-600 dark:text-slate-300 font-medium">
                      {item.formattedCurrent}
                    </span>
                    <span className="inline-flex items-center text-[13px] text-slate-400 ml-1">
                      ({item.direction === 'higher' ? '+10% higher' : '-10% lower'})
                    </span>
                  </div>
                </div>

                {/* Horizontal Bar Visual */}
                <div className="flex-1 flex items-center gap-3">
                  <div className="flex-1 bg-slate-100 dark:bg-slate-800/80 h-7 rounded-md overflow-hidden relative p-1 flex items-center">
                    {item.deltaCash > 0 && (
                      <div
                        className={`h-full rounded-sm transition-all duration-300 ${
                          item.isTopThree
                            ? 'bg-[#112D4E] dark:bg-[#7FA8D9]'
                            : 'bg-[#3F72AF]/75 dark:bg-slate-600'
                        }`}
                        style={{ width: `${barWidthPct}%` }}
                      />
                    )}
                  </div>

                  {/* 10% Cash Impact Figure */}
                  <div className="w-24 text-right shrink-0">
                    <span className={`text-[13px] font-mono font-bold tabular-nums ${item.isTopThree ? 'text-[#112D4E] dark:text-[#7FA8D9]' : 'text-slate-700 dark:text-slate-300'}`}>
                      {item.deltaCash >= 0 ? `+${formatRM(item.deltaCash, { compact: true })}` : formatRM(item.deltaCash, { compact: true })}
                    </span>
                  </div>
                </div>

                {/* Breakeven Target / Critical Threshold Note */}
                <div className="md:w-56 text-left md:text-right shrink-0 ml-7 md:ml-0">
                  <span className={`inline-block px-2.5 py-1 rounded text-[13px] font-medium font-mono ${
                    item.zeroThresholdNote.startsWith('Cannot fix')
                      ? 'bg-rose-50 dark:bg-rose-950/60 text-[#B3341F] dark:text-[#FF8B78] border border-[#B3341F]/30 dark:border-[#FF8B78]/40'
                      : item.zeroThresholdNote.startsWith('Enough nurses') || item.zeroThresholdNote.startsWith('Not critical')
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      : 'bg-[#DBE2EF] dark:bg-[#112D4E] text-[#112D4E] dark:text-[#DBE2EF] border border-[#3F72AF]/40 dark:border-[#3F72AF]/60'
                  }`}>
                    {item.zeroThresholdNote}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

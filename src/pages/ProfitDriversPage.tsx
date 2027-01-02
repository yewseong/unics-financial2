import React from 'react';
import type { Inputs } from '../engine.ts';
import { BASE_INPUTS, PRESET_SCENARIOS } from '../constants/presets.ts';
import { compareDrivers, moneyRunsOut } from '../utils/driverComparison.ts';
import { formatRM } from '../utils/format.ts';

interface ProfitDriversPageProps {
  inputs: Inputs;
  currentPreset: string;
  onOpenMobileVariables: () => void;
}

export const ProfitDriversPage: React.FC<ProfitDriversPageProps> = ({
  inputs,
  currentPreset,
  onOpenMobileVariables,
}) => {
  const { base, scenario, rows, othersEffect } = compareDrivers(BASE_INPUTS, inputs);
  const outMonth = moneyRunsOut(scenario, inputs.funding);
  const baseOutMonth = moneyRunsOut(base, BASE_INPUTS.funding);

  // Find preset name if matching
  const presetObj = PRESET_SCENARIOS.find((p) => p.id === currentPreset);
  const caseName = presetObj ? presetObj.name : 'Custom';

  // Headline builder as requested
  const lastsText = outMonth === null ? 'the money lasts all 5 years' : `the money runs out in month ${outMonth}`;
  const profitText =
    scenario.breakEvenMonth !== null
      ? `lasting profit from month ${scenario.breakEvenMonth}`
      : 'with no lasting profit';

  const headline = `${caseName} case: ${lastsText}, ${profitText}.`;

  const revenueRows = rows.filter((r) => r.group === 'revenue');
  const costRows = rows.filter((r) => r.group === 'cost');

  const formatEffect = (effect: number) => {
    if (Math.abs(effect) < 500) return 'Little effect on its own';
    const absStr = formatRM(Math.abs(effect));
    return effect < 0 ? `${absStr} less` : `${absStr} more`;
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6 text-slate-800 dark:text-slate-100">
      <div className="flex items-center justify-between lg:hidden bg-[#DBE2EF] dark:bg-slate-800 p-3 rounded-lg">
        <span className="text-sm font-bold">Parameters panel</span>
        <button
          onClick={onOpenMobileVariables}
          className="px-3 py-1 bg-[#3F72AF] text-white rounded text-xs font-semibold"
        >
          Change parameters
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight mb-2 text-[#112D4E] dark:text-white">
          {headline}
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          Showing profit drivers ranked by financial impact on five-year cash flow.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Money lasts</div>
          <div className="text-lg sm:text-xl font-bold mt-1 font-mono text-[#112D4E] dark:text-white">
            {outMonth === null ? 'All 5 years' : `Month ${outMonth}`}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Base: {baseOutMonth === null ? 'All 5 years' : `Month ${baseOutMonth}`}</div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Lasting monthly profit</div>
          <div className="text-lg sm:text-xl font-bold mt-1 font-mono text-[#112D4E] dark:text-white">
            {scenario.breakEvenMonth !== null ? `Month ${scenario.breakEvenMonth}` : 'Never'}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Base: Month {base.breakEvenMonth || 'Never'}</div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Funding needed</div>
          <div className="text-lg sm:text-xl font-bold mt-1 font-mono text-[#112D4E] dark:text-white">
            {formatRM(inputs.funding)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Base: {formatRM(BASE_INPUTS.funding)}</div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Cash after 5 years</div>
          <div className={`text-lg sm:text-xl font-bold mt-1 font-mono ${scenario.fiveYearCash < 0 ? 'text-[#B3341F]' : 'text-emerald-600'}`}>
            {formatRM(scenario.fiveYearCash)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Base: {formatRM(base.fiveYearCash)}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
          <h3 className="text-base font-bold text-[#112D4E] dark:text-white flex items-center justify-between">
            <span>Revenue drivers</span>
            <span className="text-xs font-normal text-slate-500">Impact on 5-year cash</span>
          </h3>
          <div className="space-y-4">
            {revenueRows.map((r) => {
              const maxVal = Math.max(Math.abs(r.base), Math.abs(r.scenario), 1);
              const basePct = Math.min(100, Math.max(5, (Math.abs(r.base) / maxVal) * 100));
              const scenPct = Math.min(100, Math.max(5, (Math.abs(r.scenario) / maxVal) * 100));

              return (
                <div key={r.id} className="space-y-1.5 border-b border-slate-100 dark:border-slate-800 pb-3 last:border-0">
                  <div className="flex items-center justify-between text-xs sm:text-sm font-semibold">
                    <span>{r.label}</span>
                    <span className={`font-mono font-bold ${r.effect < 0 ? 'text-[#B3341F]' : r.effect > 0 ? 'text-[#3F72AF]' : 'text-slate-500'}`}>
                      {formatEffect(r.effect)}
                    </span>
                  </div>

                  <div className="space-y-1 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="w-12 text-slate-400">Base</span>
                      <div className="flex-1 bg-slate-100 dark:bg-slate-800 h-2 rounded overflow-hidden">
                        <div className="bg-[#3F72AF] h-full" style={{ width: `${basePct}%` }}></div>
                      </div>
                      <span className="w-16 text-right font-mono">{r.base.toLocaleString()}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-12 text-slate-400">Scenario</span>
                      <div className="flex-1 bg-slate-100 dark:bg-slate-800 h-2 rounded overflow-hidden">
                        <div className="bg-[#112D4E] dark:bg-slate-300 h-full" style={{ width: `${scenPct}%` }}></div>
                      </div>
                      <span className="w-16 text-right font-mono font-semibold">{r.scenario.toLocaleString()}</span>
                    </div>
                  </div>

                  {r.lastingProfitMoved && (
                    <div className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">
                      Lasting profit: {r.lastingProfit !== null ? `month ${r.lastingProfit}` : 'never'}
                    </div>
                  )}
                  {!r.changed && (
                    <div className="text-[11px] text-slate-400">
                      Not changed. 10% worse costs {formatRM(Math.abs(r.tenPercentWorse))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
          <h3 className="text-base font-bold text-[#112D4E] dark:text-white flex items-center justify-between">
            <span>Cost drivers</span>
            <span className="text-xs font-normal text-slate-500">Impact on 5-year cash</span>
          </h3>
          <div className="space-y-4">
            {costRows.map((r) => {
              const maxVal = Math.max(Math.abs(r.base), Math.abs(r.scenario), 1);
              const basePct = Math.min(100, Math.max(5, (Math.abs(r.base) / maxVal) * 100));
              const scenPct = Math.min(100, Math.max(5, (Math.abs(r.scenario) / maxVal) * 100));

              return (
                <div key={r.id} className="space-y-1.5 border-b border-slate-100 dark:border-slate-800 pb-3 last:border-0">
                  <div className="flex items-center justify-between text-xs sm:text-sm font-semibold">
                    <span>{r.label}</span>
                    <span className={`font-mono font-bold ${r.effect < 0 ? 'text-[#B3341F]' : r.effect > 0 ? 'text-[#3F72AF]' : 'text-slate-500'}`}>
                      {formatEffect(r.effect)}
                    </span>
                  </div>

                  <div className="space-y-1 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="w-12 text-slate-400">Base</span>
                      <div className="flex-1 bg-slate-100 dark:bg-slate-800 h-2 rounded overflow-hidden">
                        <div className="bg-[#3F72AF] h-full" style={{ width: `${basePct}%` }}></div>
                      </div>
                      <span className="w-16 text-right font-mono">{r.base.toLocaleString()}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-12 text-slate-400">Scenario</span>
                      <div className="flex-1 bg-slate-100 dark:bg-slate-800 h-2 rounded overflow-hidden">
                        <div className="bg-[#112D4E] dark:bg-slate-300 h-full" style={{ width: `${scenPct}%` }}></div>
                      </div>
                      <span className="w-16 text-right font-mono font-semibold">{r.scenario.toLocaleString()}</span>
                    </div>
                  </div>

                  {r.lastingProfitMoved && (
                    <div className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">
                      Lasting profit: {r.lastingProfit !== null ? `month ${r.lastingProfit}` : 'never'}
                    </div>
                  )}
                  {!r.changed && (
                    <div className="text-[11px] text-slate-400">
                      Not changed. 10% worse costs {formatRM(Math.abs(r.tenPercentWorse))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-lg p-4 text-xs text-slate-600 dark:text-slate-400">
        Amounts show the change in five-year cash if only that driver moved from base. Together, drivers can add up to more or less.
        {Math.abs(othersEffect) >= 100 && (
          <span className="block mt-1 font-semibold">Other modified parameters impact: {formatRM(othersEffect)}</span>
        )}
      </div>
    </div>
  );
};

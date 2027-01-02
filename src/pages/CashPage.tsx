import React, { useState } from 'react';
import type { Inputs } from '../engine.ts';
import { simulate } from '../engine.ts';
import { BASE_INPUTS } from '../constants/presets.ts';
import { formatRM } from '../utils/format.ts';
import { moneyRunsOut } from '../utils/driverComparison.ts';
import { PairedBars, PairedBarRow } from '../components/PairedBars.tsx';
import { FiveYearTable } from '../components/FiveYearTable.tsx';
import type { PageId } from '../constants/pageInputs.ts';

interface CashPageProps {
  inputs: Inputs;
  onNavigate: (page: PageId) => void;
  onOpenMobileVariables: () => void;
}

const getYearNet = (res: ReturnType<typeof simulate>) => {
  return [1, 2, 3, 4, 5].map((y) => {
    const yrMonths = res.months.filter((m) => m.m > (y - 1) * 12 && m.m <= y * 12);
    const net = yrMonths.reduce((a, m) => a + m.net, 0);
    return { net };
  });
};

export const CashPage: React.FC<CashPageProps> = ({ inputs, onNavigate, onOpenMobileVariables }) => {
  const result = simulate(inputs);
  const baseResult = simulate(BASE_INPUTS);
  const [showFullTable, setShowFullTable] = useState(false);

  const outMonth = moneyRunsOut(result, inputs.funding);
  const baseOutMonth = moneyRunsOut(baseResult, BASE_INPUTS.funding);

  const shortOrSpare =
    result.fiveYearCash < 0
      ? `falls short by ${formatRM(Math.abs(result.fiveYearCash))}`
      : `covers the plan with ${formatRM(result.fiveYearCash)} to spare`;

  const headline = `Funding needed of ${formatRM(inputs.funding)} ${shortOrSpare}`;

  const moneyLastsStr = outMonth === null ? 'All 5 years' : `Month ${outMonth}`;
  const baseMoneyLastsStr = baseOutMonth === null ? 'All 5 years' : `Month ${baseOutMonth}`;

  const paybackStr = result.paybackMonth !== null ? `Month ${result.paybackMonth}` : 'Not in 5 years';
  const basePaybackStr = baseResult.paybackMonth !== null ? `Month ${baseResult.paybackMonth}` : 'Not in 5 years';

  const baseNetYears = getYearNet(baseResult);
  const scenNetYears = getYearNet(result);

  const annualNetRows: PairedBarRow[] = [
    { label: 'Year 1 net result', base: baseNetYears[0].net, scenario: scenNetYears[0].net, format: 'money' },
    { label: 'Year 2 net result', base: baseNetYears[1].net, scenario: scenNetYears[1].net, format: 'money' },
    { label: 'Year 3 net result', base: baseNetYears[2].net, scenario: scenNetYears[2].net, format: 'money' },
    { label: 'Year 4 net result', base: baseNetYears[3].net, scenario: scenNetYears[3].net, format: 'money' },
    { label: 'Year 5 net result', base: baseNetYears[4].net, scenario: scenNetYears[4].net, format: 'money' },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-6 text-slate-800 dark:text-slate-100">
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
        <p className="text-xs sm:text-sm text-slate-500">
          Funding commitment, cash burn runway, and annual net cash flows.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Funding needed</div>
          <div className="text-xl font-bold mt-1 font-mono text-[#112D4E] dark:text-white">
            {formatRM(inputs.funding)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Base: {formatRM(BASE_INPUTS.funding)}</div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Money lasts</div>
          <div className="text-xl font-bold mt-1 font-mono text-[#112D4E] dark:text-white">
            {moneyLastsStr}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Base: {baseMoneyLastsStr}</div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Money back (Payback)</div>
          <div className="text-xl font-bold mt-1 font-mono text-[#112D4E] dark:text-white">
            {paybackStr}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Base: {basePaybackStr}</div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
        <h3 className="text-base font-bold text-[#112D4E] dark:text-white">Result each year (Net Cash Flow)</h3>
        <PairedBars rows={annualNetRows} />
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-[#112D4E] dark:text-white">Five-year financial table</h3>
            <p className="text-xs text-slate-500">View complete 5-year detailed income, expenses, and cash flow statement.</p>
          </div>
          <button
            onClick={() => setShowFullTable(!showFullTable)}
            className="px-4 py-2 bg-[#3F72AF]/10 hover:bg-[#3F72AF]/20 text-[#112D4E] dark:text-[#DBE2EF] font-semibold rounded-lg text-xs transition-colors"
          >
            {showFullTable ? 'Hide full table' : 'See the full table'}
          </button>
        </div>

        {showFullTable && (
          <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800">
            <FiveYearTable result={result} inputs={inputs} />
          </div>
        )}
      </div>

      <div className="flex justify-end pt-4">
        <button
          onClick={() => onNavigate('verdict')}
          className="px-6 py-2.5 bg-[#112D4E] hover:bg-[#112D4E]/90 text-white rounded-lg font-semibold text-sm transition-colors shadow"
        >
          Next: Verdict →
        </button>
      </div>
    </div>
  );
};

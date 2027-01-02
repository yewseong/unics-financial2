import React from 'react';
import type { Inputs } from '../engine.ts';
import { simulate } from '../engine.ts';
import { BASE_INPUTS } from '../constants/presets.ts';
import { formatRM } from '../utils/format.ts';
import { PairedBars, PairedBarRow } from '../components/PairedBars.tsx';
import type { PageId } from '../constants/pageInputs.ts';

interface CostsPageProps {
  inputs: Inputs;
  onNavigate: (page: PageId) => void;
  onOpenMobileVariables: () => void;
}

const getYearCosts = (res: ReturnType<typeof simulate>) => {
  return [1, 2, 3, 4, 5].map((y) => {
    const yrMonths = res.months.filter((m) => m.m > (y - 1) * 12 && m.m <= y * 12);
    const runningCosts = yrMonths.reduce((a, m) => a + m.team + m.patientMarketing + m.nurseMarketing + m.office + m.hosting + m.other, 0) / 12;
    const teamTotal = yrMonths.reduce((a, m) => a + m.team, 0);
    const mktTotal = yrMonths.reduce((a, m) => a + m.patientMarketing + m.nurseMarketing, 0);
    const officeTotal = yrMonths.reduce((a, m) => a + m.office, 0);
    const softTotal = yrMonths.reduce((a, m) => a + m.hosting + m.other, 0);
    return { runningCosts, teamTotal, mktTotal, officeTotal, softTotal };
  });
};

export const CostsPage: React.FC<CostsPageProps> = ({ inputs, onNavigate, onOpenMobileVariables }) => {
  const result = simulate(inputs);
  const baseResult = simulate(BASE_INPUTS);

  const baseYears = getYearCosts(baseResult);
  const scenYears = getYearCosts(result);

  const calcRunningY1 = scenYears[0].runningCosts;
  const calcRunningY3 = scenYears[2].runningCosts;
  const baseRunningY1 = baseYears[0].runningCosts;
  const baseRunningY3 = baseYears[2].runningCosts;

  const headline = `Running costs rise from RM${Math.round(calcRunningY1).toLocaleString()} a month in year 1 to RM${Math.round(calcRunningY3).toLocaleString()} in year 3`;

  const runningMonthsRows: PairedBarRow[] = [
    { label: 'Year 1 monthly running costs', base: baseRunningY1, scenario: calcRunningY1, format: 'money' },
    { label: 'Year 2 monthly running costs', base: baseYears[1].runningCosts, scenario: scenYears[1].runningCosts, format: 'money' },
    { label: 'Year 3 monthly running costs', base: baseRunningY3, scenario: calcRunningY3, format: 'money' },
    { label: 'Year 4 monthly running costs', base: baseYears[3].runningCosts, scenario: scenYears[3].runningCosts, format: 'money' },
    { label: 'Year 5 monthly running costs', base: baseYears[4].runningCosts, scenario: scenYears[4].runningCosts, format: 'money' },
  ];

  const sum5 = (fn: (y: (typeof scenYears)[0]) => number) => scenYears.reduce((a, y) => a + fn(y), 0);
  const baseSum5 = (fn: (y: (typeof baseYears)[0]) => number) => baseYears.reduce((a, y) => a + fn(y), 0);

  const totalCostTypesRows: PairedBarRow[] = [
    { label: '5-year core team pay', base: baseSum5((y) => y.teamTotal), scenario: sum5((y) => y.teamTotal), format: 'money' },
    { label: '5-year patient marketing', base: baseSum5((y) => y.mktTotal), scenario: sum5((y) => y.mktTotal), format: 'money' },
    { label: '5-year office rent & running', base: baseSum5((y) => y.officeTotal), scenario: sum5((y) => y.officeTotal), format: 'money' },
    { label: '5-year software & hosting', base: baseSum5((y) => y.softTotal), scenario: sum5((y) => y.softTotal), format: 'money' },
  ];

  const breakEvenY3 = result.breakEvenVisits?.[2] || 0;
  const baseBreakEvenY3 = baseResult.breakEvenVisits?.[2] || 0;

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
          Core team payroll, operating overheads, and monthly running costs.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Running costs, year 1</div>
          <div className="text-xl font-bold mt-1 font-mono text-[#112D4E] dark:text-white">
            {formatRM(calcRunningY1)}/mo
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Base: {formatRM(baseRunningY1)}/mo</div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Running costs, year 3</div>
          <div className="text-xl font-bold mt-1 font-mono text-[#112D4E] dark:text-white">
            {formatRM(calcRunningY3)}/mo
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Base: {formatRM(baseRunningY3)}/mo</div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Visits to break even, year 3</div>
          <div className="text-xl font-bold mt-1 font-mono text-[#112D4E] dark:text-white">
            {breakEvenY3.toLocaleString()} /mo
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Base: {baseBreakEvenY3.toLocaleString()} /mo</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
          <h3 className="text-base font-bold text-[#112D4E] dark:text-white">Running costs a month</h3>
          <PairedBars rows={runningMonthsRows} />
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
          <h3 className="text-base font-bold text-[#112D4E] dark:text-white">Five-year total by type</h3>
          <PairedBars rows={totalCostTypesRows} />
        </div>
      </div>

      <div className="flex justify-end pt-4">
        <button
          onClick={() => onNavigate('cash')}
          className="px-6 py-2.5 bg-[#112D4E] hover:bg-[#112D4E]/90 text-white rounded-lg font-semibold text-sm transition-colors shadow"
        >
          Next: Cash →
        </button>
      </div>
    </div>
  );
};

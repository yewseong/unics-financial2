import React from 'react';
import type { Inputs } from '../engine.ts';
import { simulate } from '../engine.ts';
import { BASE_INPUTS } from '../constants/presets.ts';
import { formatRM } from '../utils/format.ts';
import { PairedBars, PairedBarRow } from '../components/PairedBars.tsx';
import type { PageId } from '../constants/pageInputs.ts';

interface PricePageProps {
  inputs: Inputs;
  onNavigate: (page: PageId) => void;
  onOpenMobileVariables: () => void;
}

const getYears = (res: ReturnType<typeof simulate>) => {
  return [1, 2, 3, 4, 5].map((y) => {
    const yrMonths = res.months.filter((m) => m.m > (y - 1) * 12 && m.m <= y * 12);
    const income = yrMonths.reduce((a, m) => a + m.income, 0);
    return { income };
  });
};

export const PricePage: React.FC<PricePageProps> = ({ inputs, onNavigate, onOpenMobileVariables }) => {
  const result = simulate(inputs);
  const baseResult = simulate(BASE_INPUTS);

  const headline = `UNICSMED keeps ${formatRM(result.keptPerVisit)} of each ${formatRM(result.unit.patientPays)} visit`;

  const moneyGoesRows: PairedBarRow[] = [
    { label: 'Provider keeps', base: baseResult.unit.providerKeeps, scenario: result.unit.providerKeeps, format: 'money' },
    { label: 'Consumables & products', base: BASE_INPUTS.consumables - baseResult.unit.productMargin, scenario: inputs.consumables - result.unit.productMargin, format: 'money' },
    { label: 'Gateway & refunds', base: baseResult.unit.gateway + baseResult.unit.refunds, scenario: result.unit.gateway + result.unit.refunds, format: 'money' },
    { label: 'Messaging & insurance', base: BASE_INPUTS.messaging + BASE_INPUTS.insurance + baseResult.unit.travel, scenario: inputs.messaging + inputs.insurance + result.unit.travel, format: 'money' },
    { label: 'Partner commission', base: baseResult.affiliatePerVisit, scenario: result.affiliatePerVisit, format: 'money' },
    { label: 'UNICSMED kept after costs', base: baseResult.keptPerVisit, scenario: result.keptPerVisit, format: 'money' },
  ];

  const baseYears = getYears(baseResult);
  const scenYears = getYears(result);

  const incomeYears: PairedBarRow[] = [
    { label: 'Year 1 income', base: baseYears[0].income, scenario: scenYears[0].income, format: 'money' },
    { label: 'Year 2 income', base: baseYears[1].income, scenario: scenYears[1].income, format: 'money' },
    { label: 'Year 3 income', base: baseYears[2].income, scenario: scenYears[2].income, format: 'money' },
    { label: 'Year 4 income', base: baseYears[3].income, scenario: scenYears[3].income, format: 'money' },
    { label: 'Year 5 income', base: baseYears[4].income, scenario: scenYears[4].income, format: 'money' },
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
          Visit pricing, share splits, and UNICSMED gross margin per booking.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Patient pays</div>
          <div className="text-xl font-bold mt-1 font-mono text-[#112D4E] dark:text-white">
            {formatRM(result.unit.patientPays)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Base: {formatRM(baseResult.unit.patientPays)}</div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">UNICSMED income per visit</div>
          <div className="text-xl font-bold mt-1 font-mono text-[#112D4E] dark:text-white">
            {formatRM(result.unit.fee)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Base: {formatRM(baseResult.unit.fee)}</div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Kept after visit costs</div>
          <div className="text-xl font-bold mt-1 font-mono text-[#112D4E] dark:text-white">
            {formatRM(result.keptPerVisit)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Base: {formatRM(baseResult.unit.fee ? baseResult.keptPerVisit : 0)}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
          <h3 className="text-base font-bold text-[#112D4E] dark:text-white">Where the patient&apos;s money goes</h3>
          <PairedBars rows={moneyGoesRows} />
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
          <h3 className="text-base font-bold text-[#112D4E] dark:text-white">UNICSMED income a year</h3>
          <PairedBars rows={incomeYears} />
        </div>
      </div>

      <div className="flex justify-end pt-4">
        <button
          onClick={() => onNavigate('patients')}
          className="px-6 py-2.5 bg-[#112D4E] hover:bg-[#112D4E]/90 text-white rounded-lg font-semibold text-sm transition-colors shadow"
        >
          Next: Patients →
        </button>
      </div>
    </div>
  );
};

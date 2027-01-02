import React, { useState } from 'react';
import type { Inputs } from '../engine.ts';
import { simulate } from '../engine.ts';
import { BASE_INPUTS } from '../constants/presets.ts';
import { formatRM } from '../utils/format.ts';
import { PairedBars, PairedBarRow } from '../components/PairedBars.tsx';
import { MilestonesTable } from '../components/MilestonesTable.tsx';
import type { PageId } from '../constants/pageInputs.ts';

interface PatientsPageProps {
  inputs: Inputs;
  onNavigate: (page: PageId) => void;
  onOpenMobileVariables: () => void;
}

const getYearStats = (res: ReturnType<typeof simulate>) => {
  return [1, 2, 3, 4, 5].map((y) => {
    const yrMonths = res.months.filter((m) => m.m > (y - 1) * 12 && m.m <= y * 12);
    const newPatients = yrMonths.reduce((a, m) => a + m.newPatients, 0) / 12;
    const visits = yrMonths.reduce((a, m) => a + m.visits, 0) / 12;
    return { newPatients, visits };
  });
};

export const PatientsPage: React.FC<PatientsPageProps> = ({ inputs, onNavigate, onOpenMobileVariables }) => {
  const result = simulate(inputs);
  const baseResult = simulate(BASE_INPUTS);
  const [showFullTable, setShowFullTable] = useState(false);

  const timesEarned = inputs.patientCost > 0 ? result.patientValue / inputs.patientCost : 0;
  const baseTimesEarned = BASE_INPUTS.patientCost > 0 ? baseResult.patientValue / BASE_INPUTS.patientCost : 0;

  const headline = `Each patient earns ${timesEarned.toFixed(1)} times what it costs to win one`;

  const baseYears = getYearStats(baseResult);
  const scenYears = getYearStats(result);

  const newPatientsRows: PairedBarRow[] = [
    { label: 'Year 1 new patients/mo', base: baseYears[0].newPatients, scenario: scenYears[0].newPatients },
    { label: 'Year 2 new patients/mo', base: baseYears[1].newPatients, scenario: scenYears[1].newPatients },
    { label: 'Year 3 new patients/mo', base: baseYears[2].newPatients, scenario: scenYears[2].newPatients },
    { label: 'Year 4 new patients/mo', base: baseYears[3].newPatients, scenario: scenYears[3].newPatients },
    { label: 'Year 5 new patients/mo', base: baseYears[4].newPatients, scenario: scenYears[4].newPatients },
  ];

  const visitsRows: PairedBarRow[] = [
    { label: 'Year 1 visits/mo', base: baseYears[0].visits, scenario: scenYears[0].visits },
    { label: 'Year 2 visits/mo', base: baseYears[1].visits, scenario: scenYears[1].visits },
    { label: 'Year 3 visits/mo', base: baseYears[2].visits, scenario: scenYears[2].visits },
    { label: 'Year 4 visits/mo', base: baseYears[3].visits, scenario: scenYears[3].visits },
    { label: 'Year 5 visits/mo', base: baseYears[4].visits, scenario: scenYears[4].visits },
  ];

  const breakEvenRows: PairedBarRow[] = [
    { label: 'Year 3 visits actual', base: baseYears[2].visits, scenario: scenYears[2].visits },
    { label: 'Year 3 break-even visits needed', base: baseResult.breakEvenVisits?.[2] || 0, scenario: result.breakEvenVisits?.[2] || 0 },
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
          Patient acquisition cost, lifetime value, and monthly visit volume.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Earned per patient</div>
          <div className="text-xl font-bold mt-1 font-mono text-[#112D4E] dark:text-white">
            {formatRM(result.patientValue)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Base: {formatRM(baseResult.patientValue)}</div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Cost per new patient</div>
          <div className="text-xl font-bold mt-1 font-mono text-[#112D4E] dark:text-white">
            {formatRM(inputs.patientCost)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Base: {formatRM(BASE_INPUTS.patientCost)}</div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Times earned back (aim for 3)</div>
          <div className="text-xl font-bold mt-1 font-mono text-[#112D4E] dark:text-white">
            {timesEarned.toFixed(1)}x
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Base: {baseTimesEarned.toFixed(1)}x</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
          <h3 className="text-base font-bold text-[#112D4E] dark:text-white">New patients a month</h3>
          <PairedBars rows={newPatientsRows} />
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
          <h3 className="text-base font-bold text-[#112D4E] dark:text-white">Visits a month & break-even</h3>
          <PairedBars rows={visitsRows} />
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
            <PairedBars rows={breakEvenRows} />
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-[#112D4E] dark:text-white">Detailed milestones</h3>
            <p className="text-xs text-slate-500">View complete 5-year monthly milestone breakdown.</p>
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
            <MilestonesTable result={result} />
          </div>
        )}
      </div>

      <div className="flex justify-end pt-4">
        <button
          onClick={() => onNavigate('nurses')}
          className="px-6 py-2.5 bg-[#112D4E] hover:bg-[#112D4E]/90 text-white rounded-lg font-semibold text-sm transition-colors shadow"
        >
          Next: Nurses →
        </button>
      </div>
    </div>
  );
};
